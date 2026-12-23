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

// Everything cached belongs to the account, not only its session, so the next account in this
// tab never sees it.
export const forgetAccount = (queryClient: QueryClient): void => {
  queryClient.removeQueries();
};
