import type { QueryClient } from "@tanstack/react-query";

import { authClient } from "@/lib/auth-client";

const SESSION_KEY = ["session"];
const REUSE_FOR = 60 * 1000;

// Only a signed-in answer is reused, so somebody who has just signed in gets straight in.
export const currentSession = (queryClient: QueryClient) =>
  queryClient.fetchQuery({
    queryKey: SESSION_KEY,
    queryFn: () => authClient.getSession(),
    staleTime: (query) => (query.state.data?.data ? REUSE_FOR : 0),
    // Offline, the check should fail straight away rather than wait for a connection.
    networkMode: "always",
    meta: { showsOwnError: true },
  });

// Whether this tab has already seen somebody signed in, however long ago it checked.
export const isSessionKnown = (queryClient: QueryClient): boolean => {
  const session =
    queryClient.getQueryData<Awaited<ReturnType<typeof currentSession>>>(
      SESSION_KEY
    );

  return Boolean(session?.data);
};

// For a change to the signed-in person, such as their name: the next check asks the server again.
// Signing in or out needs forgetAccount.
export const recheckSession = (queryClient: QueryClient): void => {
  queryClient.removeQueries({ queryKey: SESSION_KEY });
};

// Everything cached belongs to the account, not only its session, so the next account in this
// tab never sees it.
export const forgetAccount = (queryClient: QueryClient): void => {
  queryClient.removeQueries();
};
