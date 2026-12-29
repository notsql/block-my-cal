import {
  createFileRoute,
  Outlet,
  redirect,
  useMatch,
} from "@tanstack/react-router";

import { AppHeader } from "@/components/app-header";
import { FormatProvider } from "@/components/format-provider";
import UserMenu from "@/components/user-menu";
import { authClient } from "@/lib/auth-client";
import { hasName } from "@/lib/has-name";
import { preferencesOf } from "@/lib/preferences";
import { currentSession, isSessionKnown } from "@/lib/session";

import { loadFirstData } from "./-components/load-first-data";
import { PageOutline } from "./-components/page-outline";

const AuthLayout = () => {
  const { session } = Route.useRouteContext();
  // An event page brings its own bar, named after the event.
  const inEvent = useMatch({
    from: "/_auth/events/$eventId",
    shouldThrow: false,
  });

  return (
    <FormatProvider preferences={preferencesOf(session.data?.user ?? {})}>
      <div className="flex min-h-svh flex-col">
        {inEvent === undefined ? (
          <AppHeader>
            <UserMenu />
          </AppHeader>
        ) : null}
        <Outlet />
      </div>
    </FormatProvider>
  );
};

// Shown while the session is checked.
const AuthPending = () => {
  // Starts the account menu's own request, so that its answer is there as early as the menu.
  authClient.useSession();

  return (
    <div className="flex min-h-svh flex-col">
      <PageOutline />
    </div>
  );
};

export const Route = createFileRoute("/_auth")({
  ssr: false,
  pendingComponent: AuthPending,
  component: AuthLayout,
  beforeLoad: async ({
    abortController,
    context,
    location,
    matches = [],
    preload,
  }) => {
    // The check can be slow, so the page's data is asked for alongside it.
    if (!(preload || isSessionKnown(context.queryClient))) {
      loadFirstData({ abortController, context, preload }, matches);
    }

    const session = await currentSession(context.queryClient);

    if (!session.data) {
      throw redirect({ to: "/login" });
    }

    if (!hasName(session.data.user)) {
      throw redirect({ to: "/welcome", search: { redirect: location.href } });
    }

    return { session };
  },
});
