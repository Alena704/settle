import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });

          Object.entries(headers).forEach(([name, value]) => {
            supabaseResponse.headers.set(name, value);
          });
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;
  const appMetadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = appMetadata?.role === "admin" ? "admin" : "guest";
  const path = request.nextUrl.pathname;
  let destination: string | null = null;

  if ((path === "/bookings" || path.startsWith("/bookings/")) && !userId) destination = "/";
  else if ((path === "/admin" || path.startsWith("/admin/")) && !userId) destination = "/";
  else if (path === "/" && userId) destination = role === "admin" ? "/admin/bookings" : "/bookings";
  else if ((path === "/admin" || path.startsWith("/admin/")) && role !== "admin") destination = "/bookings";
  else if ((path === "/bookings" || path.startsWith("/bookings/")) && role === "admin") destination = "/admin/bookings";

  if (destination) {
    const redirect = NextResponse.redirect(new URL(destination, request.url));
    supabaseResponse.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return supabaseResponse;
}
