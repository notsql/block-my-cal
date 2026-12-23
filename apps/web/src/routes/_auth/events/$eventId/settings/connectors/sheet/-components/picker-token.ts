import { AuthProvider, GOOGLE_SHEETS_SCOPE } from "@bmc/models/auth";

import { scopedToken } from "@/lib/scoped-token";

// Google's picker runs in the browser, so it needs the organiser's own access token.
export const pickerToken = async (): Promise<string | null> =>
  await scopedToken({
    provider: AuthProvider.Google,
    scope: GOOGLE_SHEETS_SCOPE,
  });
