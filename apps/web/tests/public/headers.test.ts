import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const INDENTED = /^\s/u;

interface HeaderRule {
  headers: [name: string, value: string][];
  pattern: string;
}

// Cloudflare's format: an unindented URL pattern, then its indented `Name: value` lines.
const readRules = (): HeaderRule[] => {
  const file = readFileSync(
    path.resolve(import.meta.dirname, "../../public/_headers"),
    "utf-8"
  );
  const rules: HeaderRule[] = [];

  for (const line of file.split("\n")) {
    const text = line.trim();

    if (text === "" || text.startsWith("#")) {
      continue;
    }

    if (!INDENTED.test(line)) {
      rules.push({ headers: [], pattern: text });
      continue;
    }

    const colon = text.indexOf(":");

    rules
      .at(-1)
      ?.headers.push([text.slice(0, colon), text.slice(colon + 1).trim()]);
  }

  return rules;
};

const headersFor = (pattern: string): [name: string, value: string][] =>
  readRules()
    .filter((rule) => rule.pattern === pattern)
    .flatMap((rule) => rule.headers);

const readHeaders = (): Headers => new Headers(headersFor("/*"));

describe("_headers", () => {
  it("has one rule for every static file and one for the built files", () => {
    const patterns = readRules().map((rule) => rule.pattern);

    expect(patterns.toSorted()).toEqual(["/*", "/assets/*"]);
  });

  // Built files carry a content hash in their name. Cloudflare applies every matching rule,
  // so this one adds caching only and leaves the security headers to the other.
  it("lets browsers keep built files for a year without rechecking", () => {
    expect(headersFor("/assets/*")).toEqual([
      ["Cache-Control", "public, max-age=31536000, immutable"],
    ]);
  });

  it("carries exactly the site's security headers", () => {
    const sent = headersFor("/*");

    expect(sent).toHaveLength(6);
    expect(Object.fromEntries(sent)).toEqual({
      "Content-Security-Policy":
        "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://onedrive.live.com https://*.sharepoint.com",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
  });

  it("forbids other sites from framing the page", () => {
    const headers = readHeaders();

    expect(headers.get("content-security-policy")).toContain(
      "frame-ancestors 'none'"
    );
    expect(headers.get("x-frame-options")).toBe("DENY");
  });

  // Google checks the Picker's API key against the origin in the Referer, so other sites get
  // the origin; never the path, where guest and invite links carry their token.
  it("sends other sites the origin only, keeping link tokens out of their Referer", () => {
    expect(readHeaders().get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin"
    );
  });

  // Microsoft's file picker is opened by posting a form to it.
  it("lets forms go only to this site and Microsoft's file picker", () => {
    expect(readHeaders().get("content-security-policy")).toContain(
      "form-action 'self' https://onedrive.live.com https://*.sharepoint.com"
    );
  });

  it("stops content sniffing and pins HTTPS", () => {
    const headers = readHeaders();

    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("strict-transport-security")).toContain("max-age=");
  });
});
