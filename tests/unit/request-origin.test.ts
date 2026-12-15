import { describe, expect, it } from "vitest";
import { isAllowedRequestOrigin } from "@/lib/bookings/request-origin";

function request(host: string, origin?: string, extra: Record<string, string> = {}) {
  return new Request("http://localhost:3100/api/bookings/id/route", {
    method: "POST",
    headers: { host, ...(origin === undefined ? {} : { origin }), ...extra },
  });
}

describe("request origin", () => {
  it.each(["localhost:3100", "127.0.0.1:3100"])("accepts the actual host %s", (host) => {
    expect(isAllowedRequestOrigin(request(host, `http://${host}`))).toBe(true);
  });

  it("rejects foreign origins and different ports", () => {
    expect(isAllowedRequestOrigin(request("127.0.0.1:3100", "http://evil.example:3100"))).toBe(false);
    expect(isAllowedRequestOrigin(request("localhost:3100", "http://localhost:3000"))).toBe(false);
    expect(isAllowedRequestOrigin(request("localhost:3100", "null"))).toBe(false);
  });

  it("ignores spoofed forwarded headers", () => {
    expect(isAllowedRequestOrigin(request("localhost:3100", "https://evil.example", {
      "x-forwarded-host": "evil.example", "x-forwarded-proto": "https",
    }))).toBe(false);
    expect(isAllowedRequestOrigin(request("localhost:3100, evil.example", "http://localhost:3100"))).toBe(false);
    expect(isAllowedRequestOrigin(request("evil.example", "http://evil.example"))).toBe(false);
  });

  it("allows requests without Origin for authenticated non-browser clients", () => {
    expect(isAllowedRequestOrigin(request("localhost:3100"))).toBe(true);
  });

  it("checks scheme and rejects non-origin values", () => {
    expect(isAllowedRequestOrigin(request("localhost:3100", "https://localhost:3100"))).toBe(false);
    expect(isAllowedRequestOrigin(request("localhost:3100", "http://localhost:3100/path"))).toBe(false);
    expect(isAllowedRequestOrigin(new Request("https://settle.example/api", {
      headers: { host: "settle.example", origin: "https://settle.example" },
    }))).toBe(true);
  });
});
