const TOKEN_BYTES = 32;
const TRAILING_PADDING = /[=]+$/u;

const toBase64Url = (bytes: Uint8Array): string => {
  const binary = String.fromCharCode(...bytes);

  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(TRAILING_PADDING, "");
};

// Links carry the token; the database keeps only its SHA-256, so a leaked database leaks no working links.
export const hashToken = async (token: string): Promise<string> => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );

  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
};

export const newToken = async (): Promise<{ token: string; hash: string }> => {
  const token = toBase64Url(
    crypto.getRandomValues(new Uint8Array(TOKEN_BYTES))
  );

  return { token, hash: await hashToken(token) };
};
