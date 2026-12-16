/**
 * Compare the browser's Origin with the incoming HTTP Host. Next may construct
 * request.url with an internal hostname behind a proxy. Forwarded headers are
 * intentionally ignored because clients can supply them.
 */
export function isAllowedRequestOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin === null) return true; // Non-browser clients still require authentication.

  const host = request.headers.get("host");
  if (!host || /[\s,/@\\?#]/.test(host)) return false;

  try {
    const requestUrl = new URL(request.url);
    const protocol = requestUrl.protocol;
    if (protocol !== "http:" && protocol !== "https:") return false;
    const target = new URL(`${protocol}//${host}`);
    const source = new URL(origin);
    // Next's internal URL can use localhost for a request to 127.0.0.1.
    // Only allow this hostname difference for loopback on the same port.
    const loopback = (hostname: string) => hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
    const sameEndpoint = target.origin === requestUrl.origin
      || (loopback(target.hostname) && loopback(requestUrl.hostname) && target.port === requestUrl.port);
    if (!sameEndpoint) return false;
    // Origin must be a serialized origin, with no path or credentials.
    return origin === source.origin && source.origin === target.origin;
  } catch {
    return false;
  }
}
