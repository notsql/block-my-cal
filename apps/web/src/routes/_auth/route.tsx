import {
  createFileRoute,
  Outlet,
  redirect,
  useMatch,
} from "@tanstack/react-router";

import { AppHeader } from "@/components/app-header";
import { hasName } from "@/lib/has-name";
import { currentSession } from "@/lib/session";

const AuthLayout = () => {
  // An event page brings its own bar, named after the event.
  const inEvent = useMatch({
    from: "/_auth/events/$eventId",
    shouldThrow: false,
  });

  return (
    <div className="flex min-h-svh flex-col">
      {inEvent === undefined ? <AppHeader /> : null}
      <Outlet />
    </div>
  );
};

export const Route = createFileRoute("/_auth")({
  ssr: false,
  component: AuthLayout,
  beforeLoad: async ({ context, location }) => {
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
