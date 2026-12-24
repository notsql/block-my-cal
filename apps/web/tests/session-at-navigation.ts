import type { QueryClient } from "@tanstack/react-query";

import { currentSession } from "@/lib/session";

import type { renderWithRouter } from "./render-with-router";

// What authClient.getSession() resolves to when somebody is signed in.
export const signedInAs = (email: string, name = "Ada", emailVerified = true) =>
  ({ data: { user: { email, emailVerified, name } }, error: null }) as never;

// Whose session the app sees at the moment it navigates, as the next page's check would.
export const watchSessionAtNavigation = (
  router: ReturnType<typeof renderWithRouter>["router"],
  queryClient: QueryClient
): (() => Promise<string | undefined>) => {
  let seen: ReturnType<typeof currentSession> | undefined;

  router.history.subscribe(() => {
    seen ??= currentSession(queryClient);
  });

  return async () => {
    if (seen === undefined) {
      throw new Error("The app has not navigated");
    }

    const session = await seen;

    return session.data?.user.email;
  };
};
