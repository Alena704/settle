import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const adminPassword = process.env.SETTLE_E2E_ADMIN_PASSWORD;
const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
const accountsAvailable = Boolean(supabaseUrl && publishableKey && adminPassword && guestPassword);

type ApiResult = { status: number; body: any };

function recordEvidence(evidence: Record<string, unknown>, key: string, value: unknown) {
  evidence[key] = value;
  console.info(`SUPABASE_API_EVIDENCE ${key}=${JSON.stringify(value)}`);
}

async function apiRequest(path: string, token?: string, method = "GET", body?: unknown): Promise<ApiResult> {
  const headers: Record<string, string> = { apikey: publishableKey! };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    headers.Prefer = "return=representation";
  }
  const response = await fetch(`${supabaseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let responseBody: any = null;
  try {
    responseBody = await response.json();
  } catch {
    // Keep an empty/non-JSON response as null in the redacted evidence.
  }
  return { status: response.status, body: responseBody };
}

test("Supabase RLS, roles, constraints, and admin CRUD", async () => {
  test.skip(!accountsAvailable, "Установите SETTLE_E2E_ADMIN_PASSWORD и SETTLE_E2E_GUEST_PASSWORD для интеграционной проверки без хранения паролей в проекте.");

  const evidence: Record<string, unknown> = {};
  const anonymous = createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const admin = createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const guest = createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: anonymousError } = await anonymous.from("bookings").select("id").limit(1);
  expect(anonymousError?.code).toBe("42501");

  const { data: adminSession, error: adminSignInError } = await admin.auth.signInWithPassword({ email: "admin@settle.example", password: adminPassword! });
  if (adminSignInError || !adminSession.user) throw new Error("Admin test account could not sign in.");
  const { data: guestSession, error: guestSignInError } = await guest.auth.signInWithPassword({ email: "guest@settle.example", password: guestPassword! });
  if (guestSignInError || !guestSession.user) throw new Error("Guest test account could not sign in.");
  const adminToken = adminSession.session?.access_token;
  const guestToken = guestSession.session?.access_token;
  if (!adminToken || !guestToken) throw new Error("Test accounts did not return user sessions.");
  const adminId = adminSession.user.id;
  const guestId = guestSession.user.id;

  let createdIds: string[] = [];
  let checkInFixtureId: string | null = null;
  let originalMetadata: Record<string, unknown> | null = null;
  let shouldRestoreMetadata = false;
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    expect(guestSession.user.app_metadata?.role).toBe("guest");

    const anonymousApi = await apiRequest("/rest/v1/bookings?select=id&limit=1");
    recordEvidence(evidence, "anonymous", { http: anonymousApi.status, code: anonymousApi.body?.code ?? null });
    expect(anonymousApi.status).toBe(401);
    expect(anonymousApi.body?.code).toBe("42501");

    originalMetadata = guestSession.user.user_metadata ?? {};
    shouldRestoreMetadata = true;
    const editableMetadataAttempt = await apiRequest("/auth/v1/user", guestToken, "PUT", { data: { ...originalMetadata, role: "admin" } });
    const editableMetadataAfter = await apiRequest("/auth/v1/user", guestToken);
    recordEvidence(evidence, "userMetadataRoleAttempt", {
      http: editableMetadataAttempt.status,
      userMetadataRoleAfter: editableMetadataAfter.body?.user_metadata?.role ?? null,
      appRoleAfter: editableMetadataAfter.body?.app_metadata?.role ?? null,
    });
    expect(editableMetadataAttempt.status).toBe(200);
    expect(editableMetadataAfter.body?.user_metadata?.role).toBe("admin");
    expect(editableMetadataAfter.body?.app_metadata?.role).toBe("guest");

    const { data: hotelRows, error: hotelError } = await admin.from("hotels").select("id").limit(1);
    expect(hotelError).toBeNull();
    const { data: profiles, error: profileError } = await admin.from("profiles").select("user_id").eq("user_id", adminId).limit(1);
    expect(profileError).toBeNull();
    const hotelId = hotelRows?.[0]?.id;
    const adminProfileId = profiles?.[0]?.user_id;
    expect(hotelId).toBeTruthy();
    expect(adminProfileId).toBe(adminId);

    const basePayload = {
      guest_id: adminProfileId!, hotel_id: hotelId!, external_source: "settle-e2e", external_booking_id: suffix,
      check_in: "2027-01-10", check_out: "2027-01-12", status: "confirmed", room_type: "Тестовый номер",
      guest_count: 1, total_amount: 1000, paid_amount: 0, currency: "RUB",
    };
    const { data: inserted, error: insertError } = await admin.from("bookings").insert(basePayload).select("id").single();
    expect(insertError).toBeNull();
    const fixtureId = inserted!.id as string;
    createdIds.push(fixtureId);

    const { data: severny, error: hotelLookupError } = await admin.from("hotels").select("id").eq("slug", "hotel-severny-demo").single();
    expect(hotelLookupError).toBeNull();
    expect(severny?.id).toBeTruthy();
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(`${today}T00:00:00.000Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const { data: checkInFixture, error: checkInInsertError } = await admin.from("bookings").insert({
      ...basePayload,
      guest_id: guestId,
      hotel_id: severny!.id,
      external_source: "settle-e2e-check-in",
      external_booking_id: suffix,
      check_in: today,
      check_out: tomorrow.toISOString().slice(0, 10),
      room_type: "Тестовый номер для заселения",
    }).select("id").single();
    expect(checkInInsertError).toBeNull();
    checkInFixtureId = checkInFixture!.id as string;
    createdIds.push(checkInFixtureId);

    const { error: anonymousCheckInError } = await anonymous.rpc("complete_guest_check_in", { p_booking_id: checkInFixtureId });
    expect(anonymousCheckInError).not.toBeNull();

    const futureCheckIn = new Date(`${today}T00:00:00.000Z`);
    futureCheckIn.setUTCDate(futureCheckIn.getUTCDate() + 3);
    const futureCheckOut = new Date(futureCheckIn);
    futureCheckOut.setUTCDate(futureCheckOut.getUTCDate() + 1);
    const futureExternalId = `${suffix}-future`;
    const { data: futureFixture, error: futureInsertError } = await admin.from("bookings").insert({
      ...basePayload,
      guest_id: guestId,
      hotel_id: severny!.id,
      external_source: "settle-e2e-check-in",
      external_booking_id: futureExternalId,
      check_in: futureCheckIn.toISOString().slice(0, 10),
      check_out: futureCheckOut.toISOString().slice(0, 10),
      room_type: "Тестовый будущий номер",
    }).select("id").single();
    expect(futureInsertError).toBeNull();
    const futureFixtureId = futureFixture!.id as string;
    createdIds.push(futureFixtureId);
    const { data: earlyTransition, error: earlyTransitionError } = await guest.rpc("complete_guest_check_in", { p_booking_id: futureFixtureId });
    expect(earlyTransitionError).toBeNull();
    expect(earlyTransition).toBe(false);

    const { data: transitioned, error: checkInError } = await guest.rpc("complete_guest_check_in", { p_booking_id: checkInFixtureId });
    expect(checkInError).toBeNull();
    expect(transitioned).toBe(true);
    const { data: adminTransition, error: adminTransitionError } = await admin.rpc("complete_guest_check_in", { p_booking_id: checkInFixtureId });
    expect(adminTransitionError).toBeNull();
    expect(adminTransition).toBe(false);
    const { data: repeated, error: repeatedError } = await guest.rpc("complete_guest_check_in", { p_booking_id: checkInFixtureId });
    expect(repeatedError).toBeNull();
    expect(repeated).toBe(true);
    const { data: persisted, error: persistedError } = await guest.from("bookings").select("status,room_type").eq("id", checkInFixtureId).single();
    expect(persistedError).toBeNull();
    expect(persisted?.status).toBe("checked_in");
    expect(persisted?.room_type).toBe("Тестовый номер для заселения");
    const { data: ownWifi, error: ownWifiError } = await guest.rpc("get_booking_wifi", { p_booking_id: checkInFixtureId });
    expect(ownWifiError).toBeNull();
    expect(ownWifi).toHaveLength(1);
    const { data: foreignTransition, error: foreignTransitionError } = await guest.rpc("complete_guest_check_in", { p_booking_id: fixtureId });
    expect(foreignTransitionError).toBeNull();
    expect(foreignTransition).toBe(false);
    const { data: guestFieldUpdate, error: guestFieldUpdateError } = await guest.from("bookings")
      .update({ room_type: "Изменение поля гостем запрещено" }).eq("id", checkInFixtureId).select("id");
    expect(guestFieldUpdateError).toBeNull();
    expect(guestFieldUpdate).toHaveLength(0);

    const foreignRead = await apiRequest(`/rest/v1/bookings?select=id&id=eq.${fixtureId}`, guestToken);
    recordEvidence(evidence, "foreignBookingRead", { http: foreignRead.status, rows: Array.isArray(foreignRead.body) ? foreignRead.body.length : null });
    expect(foreignRead.status).toBe(200);
    expect(Array.isArray(foreignRead.body) && foreignRead.body.length).toBe(0);

    const foreignUpdate = await apiRequest(`/rest/v1/bookings?id=eq.${fixtureId}`, guestToken, "PATCH", { room_type: "Гостевое изменение запрещено" });
    const unchangedRow = await apiRequest(`/rest/v1/bookings?select=room_type&id=eq.${fixtureId}`, adminToken);
    recordEvidence(evidence, "foreignBookingUpdate", {
      http: foreignUpdate.status,
      returnedRows: Array.isArray(foreignUpdate.body) ? foreignUpdate.body.length : null,
      originalValueUnchanged: unchangedRow.body?.[0]?.room_type === basePayload.room_type,
    });
    expect(foreignUpdate.status).toBe(200);
    expect(Array.isArray(foreignUpdate.body) && foreignUpdate.body.length).toBe(0);
    expect(unchangedRow.body?.[0]?.room_type).toBe(basePayload.room_type);

    const { data: guestRows, error: guestReadError } = await guest.from("bookings").select("id,guest_id");
    expect(guestReadError).toBeNull();
    expect(guestRows?.every((row) => row.guest_id === guestId)).toBe(true);
    const { data: foreignRows, error: foreignReadError } = await guest.from("bookings").select("id").eq("id", fixtureId);
    expect(foreignReadError).toBeNull();
    expect(foreignRows).toHaveLength(0);

    const { data: guestInsert, error: guestInsertError } = await guest.from("bookings")
      .insert({ ...basePayload, guest_id: guestId, external_booking_id: `${suffix}-guest` }).select("id");
    if (guestInsert?.length) createdIds.push(...guestInsert.map((row) => row.id as string));
    expect(guestInsertError?.code).toBe("42501");
    const { data: guestUpdate, error: guestUpdateError } = await guest.from("bookings")
      .update({ room_type: "Изменение гостя запрещено" }).eq("id", fixtureId).select("id");
    expect(guestUpdateError).toBeNull();
    expect(guestUpdate).toHaveLength(0);
    const { data: guestDelete, error: guestDeleteError } = await guest.from("bookings").delete().eq("id", fixtureId).select("id");
    expect(guestDeleteError).toBeNull();
    expect(guestDelete).toHaveLength(0);

    const { error: invalidDateError } = await admin.from("bookings").insert({ ...basePayload, external_booking_id: `${suffix}-invalid`, check_out: basePayload.check_in });
    expect(invalidDateError?.code).toBe("23514");

    const invalidPayloads = [
      { name: "floor", values: { floor: 301 } },
      { name: "decimalScale", values: { paid_amount: 1.001 } },
      { name: "amountRange", values: { total_amount: 10_000_000_000 } },
    ];
    for (const [index, invalid] of invalidPayloads.entries()) {
      const result = await apiRequest("/rest/v1/bookings", adminToken, "POST", {
        ...basePayload,
        external_booking_id: `${suffix}-invalid-${index}`,
        ...invalid.values,
      });
      if (result.status >= 200 && result.status < 300) {
        const insertedRows = Array.isArray(result.body) ? result.body : result.body?.id ? [result.body] : [];
        createdIds.push(...insertedRows.map((row: { id: string }) => row.id));
      }
      recordEvidence(evidence, `invalid_${invalid.name}`, { http: result.status, code: result.body?.code ?? null });
      expect(result.status).toBe(400);
      expect(result.body?.code).toBe("23514");
    }

    const { error: updateError } = await admin.from("bookings").update({ room_type: "Обновлённый тестовый номер" }).eq("id", fixtureId);
    expect(updateError).toBeNull();
    const { error: duplicateError } = await admin.from("bookings").insert(basePayload);
    expect(duplicateError?.code).toBe("23505");
  } finally {
    if (originalMetadata && shouldRestoreMetadata) await guest.auth.updateUser({ data: originalMetadata });
    const { data: fixtures } = await admin.from("bookings").select("id")
      .in("external_source", ["settle-e2e", "settle-e2e-check-in"]).in("external_booking_id", [suffix, `${suffix}-guest`, `${suffix}-future`]);
    const fixtureIds = [...createdIds, ...(fixtures ?? []).map((row) => row.id as string)];
    if (fixtureIds.length) await admin.from("bookings").delete().in("id", [...new Set(fixtureIds)]);
  }

  console.info(`SUPABASE_API_EVIDENCE=${JSON.stringify(evidence)}`);
});
