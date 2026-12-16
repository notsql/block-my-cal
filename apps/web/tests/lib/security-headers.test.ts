import { describe, expect, it } from "vitest";

import { setSecurityHeaders } from "@/lib/security-headers";

describe("setSecurityHeaders", () => {
  it("forbids other sites from framing the page", () => {
    const headers = new Headers();

    setSecurityHeaders(headers);

    expect(headers.get("content-security-policy")).toContain(
      "frame-ancestors 'none'"
    );
    expect(headers.get("x-frame-options")).toBe("DENY");
  });

  it("keeps link tokens in the path out of other sites' Referer", () => {
    const headers = new Headers();

    setSecurityHeaders(headers);

    expect(headers.get("referrer-policy")).toBe("same-origin");
  });

  it("stops content sniffing and pins HTTPS", () => {
    const headers = new Headers();

    setSecurityHeaders(headers);

    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("strict-transport-security")).toContain("max-age=");
  });
});
