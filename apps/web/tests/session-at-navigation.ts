import type { QueryClient } from "@tanstack/react-query";

import { currentSession } from "@/lib/session";

import type { renderWithRouter } from "./render-with-router";

// What authClient.getSession() resolves to when somebody is signed in.
export const signedInAs = (
  email: string,
  name = "Ada",
  emailVerified = true,
  {
    id = "user-ada",
    image = null,
    preferences = {},
    sessionId = "ses_this",
  }: {
    id?: string;
    image?: string | null;
    // Left out, the session is one from before there were any.
    preferences?: object;
    sessionId?: string;
  } = {}
) =>
  ({
    data: {
      session: { id: sessionId },
      user: { email, emailVerified, id, image, name, ...preferences },
    },
    error: null,
  }) as never;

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
