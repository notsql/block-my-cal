// The emails signing in needs. packages/api writes and sends them.
export interface AuthEmails {
  sendCode: (message: {
    to: string;
    code: string;
    purpose: "sign-in" | "verify";
  }) => Promise<void>;
  sendUseUsualSignIn: (message: { to: string }) => Promise<void>;
}
