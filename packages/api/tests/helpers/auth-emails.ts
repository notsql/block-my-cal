import type { AuthEmails } from "@bmc/auth";
import { vi } from "vitest";

// The emails Better Auth asks for, recorded rather than sent.
export const recordingEmails = () => ({
  sendCode: vi.fn<AuthEmails["sendCode"]>(() => Promise.resolve()),
  sendUseUsualSignIn: vi.fn<AuthEmails["sendUseUsualSignIn"]>(() =>
    Promise.resolve()
  ),
});
