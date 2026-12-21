import { AuthProvider, GOOGLE_SHEETS_SCOPE } from "@bmc/models/auth";

import { authClient } from "@/lib/auth-client";

// Google's picker runs in the browser, so it needs the organiser's own access token. It is
// taken from the login most recently granted Sheets access, the one the server links.
export const pickerToken = async (): Promise<string | null> => {
  const { data: accounts } = await authClient.listAccounts();
  const [latest] = (accounts ?? [])
    .filter(
      ({ providerId, scopes }) =>
        providerId === AuthProvider.Google &&
        scopes.includes(GOOGLE_SHEETS_SCOPE)
    )
    .toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  if (!latest) {
    return null;
  }

  const { data } = await authClient.getAccessToken({ accountId: latest.id });

  return data?.accessToken ?? null;
};
