import type { AuthProvider } from "@bmc/models/auth";

import { authClient } from "@/lib/auth-client";

// The organiser's own access token, for choosing one of their files in the browser. It is
// taken from the login most recently granted the scope, the one the server links.
export const scopedToken = async (login: {
  provider: AuthProvider;
  scope: string;
}): Promise<string | null> => {
  const { data: accounts } = await authClient.listAccounts();
  const [latest] = (accounts ?? [])
    .filter(
      ({ providerId, scopes }) =>
        providerId === login.provider && scopes.includes(login.scope)
    )
    .toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  if (!latest) {
    return null;
  }

  const { data } = await authClient.getAccessToken({ accountId: latest.id });

  return data?.accessToken ?? null;
};
