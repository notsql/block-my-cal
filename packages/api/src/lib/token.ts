const TOKEN_BYTES = 32;

// Links carry the token; the database keeps only its SHA-256, so a leaked database leaks no working links.
export const hashToken = async (token: string): Promise<string> => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );

  return new Uint8Array(digest).toHex();
};

export const newToken = async (): Promise<{ token: string; hash: string }> => {
  const token = crypto
    .getRandomValues(new Uint8Array(TOKEN_BYTES))
    .toBase64({ alphabet: "base64url", omitPadding: true });

  return { token, hash: await hashToken(token) };
};
