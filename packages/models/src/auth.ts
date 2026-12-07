export type AuthIdPrefix = "usr" | "ses" | "acc" | "ver";

export const AUTH_ID_PREFIXES: Record<string, AuthIdPrefix> = {
  user: "usr",
  session: "ses",
  account: "acc",
  verification: "ver",
};
