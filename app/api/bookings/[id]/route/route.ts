import { requireUser } from "@/lib/bookings/data";

const ORS_BASE_URL = "https://api.heigit.org";
const COORDINATE_LIMITS = { latitude: 90, longitude: 180 };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 4096;
const USER_RATE_LIMIT = 10;
const USER_RATE_WINDOW_MS = 60_000;
const USER_DAILY_LIMIT = 100;
const USER_DAY_MS = 24 * 60 * 60 * 1000;
const PROVIDER_LIMITS = {
  directions: { perMinute: 30, perDay: 1800 },
  geocoding: { perMinute: 80, perDay: 900 },
} as const;

type UsageWindow = { requests: number[] };
type ProviderService = keyof typeof PROVIDER_LIMITS;
type LatLng = { latitude: number; longitude: number };
type RouteRequest = { origin?: LatLng; originAddress?: string };
type HotelDestination = { name: string; city: string; address: string; latitude: number | null; longitude: number | null };
type GeoJsonFeature = { geometry?: { coordinates?: unknown }; properties?: Record<string, unknown> };

// Best-effort per-instance limiter. It limits authenticated users before provider calls;
// Vercel may run several instances, so ORS account quotas remain the final global guard.
const usageByUser = new Map<string, UsageWindow>();
const usageByProviderService = new Map<ProviderService, UsageWindow>();

function json(data: unknown, status = 200, headers?: HeadersInit) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function isCoordinatePair(value: unknown): value is LatLng {
  if (!value || typeof value !== "object") return false;
  const point = value as Record<string, unknown>;
  return typeof point.latitude === "number" && Number.isFinite(point.latitude)
    && Math.abs(point.latitude) <= COORDINATE_LIMITS.latitude
    && typeof point.longitude === "number" && Number.isFinite(point.longitude)
    && Math.abs(point.longitude) <= COORDINATE_LIMITS.longitude;
}

function allowRequest(userId: string, now = Date.now()) {
  const existing = usageByUser.get(userId) ?? { requests: [] };
  const requests = existing.requests.filter((time) => now - time < USER_DAY_MS);
  const recent = requests.filter((time) => now - time < USER_RATE_WINDOW_MS);
  if (recent.length >= USER_RATE_LIMIT || requests.length >= USER_DAILY_LIMIT) {
    usageByUser.set(userId, { requests });
    return false;
  }
  requests.push(now);
  usageByUser.set(userId, { requests });
  if (usageByUser.size > 10_000) {
    for (const [id, window] of usageByUser) {
      if (!window.requests.some((time) => now - time < USER_DAY_MS)) usageByUser.delete(id);
      if (usageByUser.size <= 9_000) break;
    }
  }
  return true;
}

function allowProviderCall(service: ProviderService, now = Date.now()) {
  const limits = PROVIDER_LIMITS[service];
  const requests = (usageByProviderService.get(service)?.requests ?? []).filter((time) => now - time < USER_DAY_MS);
  if (requests.filter((time) => now - time < USER_RATE_WINDOW_MS).length >= limits.perMinute || requests.length >= limits.perDay) {
    usageByProviderService.set(service, { requests });
    return false;
  }
  requests.push(now);
  usageByProviderService.set(service, { requests });
  return true;
}

function parseCoordinates(value: unknown): [number, number] | null {
  if (!Array.isArray(value) || value.length < 2) return null;
  const [longitude, latitude] = value;
  if (typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > COORDINATE_LIMITS.longitude) return null;
  if (typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > COORDINATE_LIMITS.latitude) return null;
  return [longitude, latitude];
}

async function readLimitedBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty-body");
  const decoder = new TextDecoder();
  let total = 0;
  let result = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new Error("request-too-large");
    }
    result += decoder.decode(chunk.value, { stream: true });
  }
  return result + decoder.decode();
}

async function providerFetch(path: string, apiKey: string, init?: RequestInit) {
  return fetch(`${ORS_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: apiKey,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
}

function normalizedLocationText(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("ru-RU").replace(/ё/g, "е").trim();
}

function latinizeRussian(value: string) {
  const letters: Record<string, string> = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y",
    к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
    х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  };
  return normalizedLocationText(value).replace(/[а-яё]/g, (letter) => letters[letter] ?? letter);
}

async function geocode(query: string, apiKey: string, expectedCity?: string): Promise<[number, number] | null> {
  if (!allowProviderCall("geocoding")) throw new Error("provider-rate-limit");
  // Settle's hotels and address-based test origins are in Russia. A locality check
  // below prevents fuzzy matches from turning an invalid address into a distant route.
  // Live user locations are coordinates and are not restricted here.
  const params = new URLSearchParams({ text: query, size: "1", "boundary.country": "RUS" });
  const response = await providerFetch(`/pelias/v1/search?${params}`, apiKey);
  if (!response.ok) throw new Error(response.status === 429 ? "provider-rate-limit" : "provider-error");
  const result = await response.json() as { features?: GeoJsonFeature[] };
  const feature = result.features?.[0];
  if (!feature) return null;
  if (expectedCity) {
    const expected = normalizedLocationText(expectedCity);
    const expectedLatin = latinizeRussian(expectedCity);
    const properties = feature.properties ?? {};
    const locationLabels = [properties.locality, properties.localadmin, properties.county, properties.region, properties.label, properties.name]
      .filter((value): value is string => typeof value === "string")
      .map(normalizedLocationText);
    if (!locationLabels.some((label) => label.includes(expected) || label.includes(expectedLatin))) return null;
  }
  return parseCoordinates(feature.geometry?.coordinates);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestOrigin = request.headers.get("origin");
  if (requestOrigin && requestOrigin !== new URL(request.url).origin) return json({ error: "invalid-origin" }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return json({ error: "invalid-content-type" }, 415);
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) return json({ error: "request-too-large" }, 413);

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return json({ error: "invalid-booking-id" }, 400);

  let bodyText: string;
  try {
    bodyText = await readLimitedBody(request, MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof Error && error.message === "request-too-large") return json({ error: "request-too-large" }, 413);
    return json({ error: "invalid-json" }, 400);
  }
  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return json({ error: "invalid-json" }, 400);
  }
  if (!isRecord(body) || Object.keys(body).some((key) => key !== "origin" && key !== "originAddress")) {
    return json({ error: "invalid-request" }, 400);
  }

  const testMode = new URL(request.url).searchParams.get("testMode") === "1";
  const originAddress = body.originAddress;
  const origin = body.origin;
  if (originAddress !== undefined && (!testMode || typeof originAddress !== "string" || originAddress.trim().length < 3 || originAddress.length > 180 || /[\u0000-\u001f]/.test(originAddress))) {
    return json({ error: "invalid-origin-address" }, 400);
  }
  if (origin !== undefined && !isCoordinatePair(origin)) return json({ error: "invalid-origin-coordinates" }, 400);
  if (originAddress !== undefined && origin !== undefined) return json({ error: "invalid-request" }, 400);

  const { supabase, user, role } = await requireUser();
  if (!user) return json({ error: "unauthorized" }, 401);
  if (role !== "guest") return json({ error: "forbidden" }, 403);

  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select("id,hotel_id")
    .eq("id", id)
    .eq("guest_id", user.id)
    .maybeSingle();
  if (bookingError) return json({ error: "booking-lookup-failed" }, 500);
  if (!booking) return json({ error: "booking-not-found" }, 404);

  const { data: hotelData, error: hotelError } = await supabase
    .from("hotels")
    .select("name,city,address,latitude,longitude")
    .eq("id", booking.hotel_id)
    .maybeSingle();
  if (hotelError) return json({ error: "hotel-lookup-failed" }, 500);
  if (!hotelData) return json({ error: "booking-not-found" }, 404);
  const hotel = hotelData as HotelDestination;
  const apiKey = process.env.OPENROUTESERVICE_API_KEY;

  if (!allowRequest(user.id)) return json({ error: "rate-limit" }, 429, { "Retry-After": "60" });

  const destinationAddress = [hotel.address, hotel.city, "Russia"].filter(Boolean).join(", ");
  let destinationCoordinates: [number, number] | null = null;
  if (hotel.latitude !== null && hotel.longitude !== null
    && Number.isFinite(hotel.latitude) && Number.isFinite(hotel.longitude)
    && Math.abs(hotel.latitude) <= COORDINATE_LIMITS.latitude
    && Math.abs(hotel.longitude) <= COORDINATE_LIMITS.longitude) {
    destinationCoordinates = [hotel.longitude, hotel.latitude];
  } else {
    if (!destinationAddress.trim()) return json({ error: "destination-not-found" }, 422);
    if (!apiKey) return json({ error: "missing-api-key" }, 503);
    try {
      destinationCoordinates = await geocode(destinationAddress, apiKey, hotel.city);
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") return json({ error: "provider-unavailable" }, 504);
      if (error instanceof Error && error.message === "provider-rate-limit") return json({ error: "provider-rate-limit" }, 429);
      return json({ error: "provider-unavailable" }, 502);
    }
    if (!destinationCoordinates) return json({ error: "destination-not-found" }, 422);
  }

  if (origin === undefined && originAddress === undefined) {
    return json({ destination: { coordinates: destinationCoordinates } });
  }
  if (!apiKey) return json({ error: "missing-api-key" }, 503);

  let originCoordinates: [number, number] | null = null;
  if (isCoordinatePair(origin)) originCoordinates = [origin.longitude, origin.latitude];
  if (typeof originAddress === "string") {
    try {
      const expectedCity = normalizedLocationText(originAddress).includes(normalizedLocationText(hotel.city))
        || normalizedLocationText(originAddress).includes(latinizeRussian(hotel.city))
        ? hotel.city
        : undefined;
      originCoordinates = await geocode(originAddress.trim(), apiKey, expectedCity);
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") return json({ error: "provider-unavailable" }, 504);
      if (error instanceof Error && error.message === "provider-rate-limit") return json({ error: "provider-rate-limit" }, 429);
      return json({ error: "provider-unavailable" }, 502);
    }
    if (!originCoordinates) return json({ error: "origin-not-found" }, 422);
  }
  if (!originCoordinates) return json({ error: "invalid-origin" }, 400);

  try {
    if (!allowProviderCall("directions")) return json({ error: "provider-rate-limit" }, 429, { "Retry-After": "60" });
    const response = await providerFetch("/openrouteservice/v2/directions/foot-walking/geojson", apiKey, {
      method: "POST",
      body: JSON.stringify({
        coordinates: [originCoordinates, destinationCoordinates],
        instructions: true,
        language: "ru",
        preference: "recommended",
      }),
    });
    if (response.status === 429) return json({ error: "provider-rate-limit" }, 429, { "Retry-After": "60" });
    if (response.status === 401 || response.status === 403) return json({ error: "provider-credentials-or-quota" }, 502);
    if (response.status === 400 || response.status === 404 || response.status === 422) return json({ error: "route-not-found" }, 422);
    if (!response.ok) return json({ error: "provider-unavailable" }, 502);

    const result = await response.json() as { features?: GeoJsonFeature[] };
    const feature = result.features?.[0];
    if (!feature) return json({ error: "route-not-found" }, 422);
    const routeCoordinates = Array.isArray(feature.geometry?.coordinates)
      ? feature.geometry.coordinates.map(parseCoordinates).filter((point): point is [number, number] => point !== null)
      : [];
    if (routeCoordinates.length < 2) return json({ error: "route-not-found" }, 422);

    const properties = feature.properties ?? {};
    const summary = isRecord(properties.summary) ? properties.summary : {};
    const segments = Array.isArray(properties.segments) ? properties.segments : [];
    const steps = segments.flatMap((segment) => {
      if (!isRecord(segment) || !Array.isArray(segment.steps)) return [];
      return segment.steps.flatMap((step) => {
        if (!isRecord(step)) return [];
        return [{
          instruction: typeof step.instruction === "string" ? step.instruction.slice(0, 240) : "",
          name: typeof step.name === "string" && step.name.trim() !== "-" ? step.name.slice(0, 120) : "",
        }];
      });
    });
    const distance = summary.distance;
    const duration = summary.duration;
    if (typeof distance !== "number" || !Number.isFinite(distance) || typeof duration !== "number" || !Number.isFinite(duration)) {
      return json({ error: "provider-unavailable" }, 502);
    }
    return json({
      destination: { coordinates: destinationCoordinates },
      origin: { coordinates: originCoordinates },
      route: { coordinates: routeCoordinates, distance, duration, steps },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") return json({ error: "provider-unavailable" }, 504);
    return json({ error: "provider-unavailable" }, 502);
  }
}
