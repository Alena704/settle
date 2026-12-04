import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const adminPassword = process.env.SETTLE_E2E_ADMIN_PASSWORD;
const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
const accountsAvailable = Boolean(supabaseUrl && publishableKey && adminPassword && guestPassword);

test("Supabase RLS, roles, constraints, and admin CRUD", async () => {
  test.skip(!accountsAvailable, "Установите SETTLE_E2E_ADMIN_PASSWORD и SETTLE_E2E_GUEST_PASSWORD для интеграционной проверки без хранения паролей в проекте.");

  const anonymous = createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const admin = createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const guest = createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: anonymousError } = await anonymous.from("bookings").select("id").limit(1);
  expect(anonymousError?.code).toBe("42501");

  const { data: adminSession, error: adminSignInError } = await admin.auth.signInWithPassword({ email: "admin@settle.example", password: adminPassword! });
  if (adminSignInError || !adminSession.user) throw new Error("Admin test account could not sign in.");
  const { data: guestSession, error: guestSignInError } = await guest.auth.signInWithPassword({ email: "guest@settle.example", password: guestPassword! });
  if (guestSignInError || !guestSession.user) throw new Error("Guest test account could not sign in.");
  const adminId = adminSession.user.id;
  const guestId = guestSession.user.id;

  let createdIds: string[] = [];
  let originalMetadata: Record<string, unknown> | null = null;
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    expect(guestSession.user.app_metadata?.role).toBe("guest");
    originalMetadata = guestSession.user.user_metadata ?? {};
    const { data: attemptedRole, error: metadataError } = await guest.auth.updateUser({ data: { ...originalMetadata, role: "admin" } });
    expect(metadataError).toBeNull();
    expect(attemptedRole.user?.app_metadata?.role).toBe("guest");
    await guest.auth.updateUser({ data: originalMetadata });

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
    const { error: updateError } = await admin.from("bookings").update({ room_type: "Обновлённый тестовый номер" }).eq("id", fixtureId);
    expect(updateError).toBeNull();
    const { error: duplicateError } = await admin.from("bookings").insert(basePayload);
    expect(duplicateError?.code).toBe("23505");
  } finally {
    if (originalMetadata) await guest.auth.updateUser({ data: originalMetadata });
    const { data: fixtures } = await admin.from("bookings").select("id")
      .eq("external_source", "settle-e2e").in("external_booking_id", [suffix, `${suffix}-guest`]);
    const fixtureIds = [...createdIds, ...(fixtures ?? []).map((row) => row.id as string)];
    if (fixtureIds.length) await admin.from("bookings").delete().in("id", [...new Set(fixtureIds)]);
  }
});
