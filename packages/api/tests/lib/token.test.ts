import { describe, expect, it } from "vitest";

import { hashToken, newToken } from "../../src/lib/token";

const BASE64URL_32_BYTES = /^[A-Za-z0-9_-]{43}$/u;
const SHA256_HEX = /^[0-9a-f]{64}$/u;

describe("hashToken", () => {
  it("matches the published SHA-256 of a known input", async () => {
    expect(await hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });
});

describe("newToken", () => {
  it("makes a base64url token of 32 bytes", async () => {
    const { token } = await newToken();

    expect(token).toMatch(BASE64URL_32_BYTES);
  });

  it("returns the SHA-256 hex hash of the token", async () => {
    const { token, hash } = await newToken();

    expect(hash).toMatch(SHA256_HEX);
    expect(await hashToken(token)).toBe(hash);
  });

  it("is unique", async () => {
    const tokens = await Promise.all(
      Array.from({ length: 100 }, async () => (await newToken()).token)
    );

    expect(new Set(tokens).size).toBe(tokens.length);
  });
});
