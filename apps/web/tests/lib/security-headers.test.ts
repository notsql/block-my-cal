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

  // Google checks the Picker's API key against the origin in the Referer, so other sites get
  // the origin; never the path, where guest and invite links carry their token.
  it("sends other sites the origin only, keeping link tokens out of their Referer", () => {
    const headers = new Headers();

    setSecurityHeaders(headers);

    expect(headers.get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin"
    );
  });

  // Microsoft's file picker is opened by posting a form to it.
  it("lets forms go only to this site and Microsoft's file picker", () => {
    const headers = new Headers();

    setSecurityHeaders(headers);

    expect(headers.get("content-security-policy")).toContain(
      "form-action 'self' https://onedrive.live.com https://*.sharepoint.com"
    );
  });

  it("stops content sniffing and pins HTTPS", () => {
    const headers = new Headers();

    setSecurityHeaders(headers);

    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("strict-transport-security")).toContain("max-age=");
  });
});
