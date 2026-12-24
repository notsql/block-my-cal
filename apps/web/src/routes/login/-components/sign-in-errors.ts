export const UNREACHABLE =
  "We couldn't reach notcal. Check your connection and try again.";

const ARRIVAL_MESSAGES = new Map([
  [
    "account_not_linked",
    "You already have a notcal account with this email. Sign in the way you did before.",
  ],
  ["access_denied", "Sign-in was cancelled. Try again when you're ready."],
  [
    "email_not_found",
    "That account didn't share an email address. Try another way to sign in.",
  ],
]);

// What to say about the error code a provider sign-in came back with.
export const arrivalMessage = (code: string): string =>
  ARRIVAL_MESSAGES.get(code) ??
  "We couldn't sign you in. Try again, or use your email and password.";
