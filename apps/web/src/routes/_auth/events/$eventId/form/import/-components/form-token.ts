import { AuthProvider, GOOGLE_SHEETS_SCOPE } from "@bmc/models/auth";
import { queryOptions } from "@tanstack/react-query";

import { scopedToken } from "@/lib/scoped-token";

// Failing to get one is the same as having none: either way, the way on is to connect Google.
const formToken = async (): Promise<string | null> => {
  try {
    return await scopedToken({
      provider: AuthProvider.Google,
      scope: GOOGLE_SHEETS_SCOPE,
    });
  } catch {
    return null;
  }
};

// Google's picker and Forms API run in the browser, so they need the member's own access
// token. It is only fetched again when asked, since that starts the import over.
export const formTokenQuery = queryOptions({
  queryKey: ["form-import-token"],
  queryFn: formToken,
  gcTime: 0,
  networkMode: "always",
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
  staleTime: Number.POSITIVE_INFINITY,
});
