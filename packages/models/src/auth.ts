export type AuthIdPrefix = "usr" | "ses" | "acc" | "ver";

export const AUTH_ID_PREFIXES: Record<string, AuthIdPrefix> = {
  user: "usr",
  session: "ses",
  account: "acc",
  verification: "ver",
};

export const AuthProvider = {
  Google: "google",
} as const;
export type AuthProvider = (typeof AuthProvider)[keyof typeof AuthProvider];

// Lets the job runner create, change and cancel meetings on the organiser's calendar.
export const GOOGLE_CALENDAR_SCOPE =
  "https://www.googleapis.com/auth/calendar.events";
