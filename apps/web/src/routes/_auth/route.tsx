import {
  createFileRoute,
  Outlet,
  redirect,
  useMatch,
} from "@tanstack/react-router";

import { AppHeader } from "@/components/app-header";
import { authClient } from "@/lib/auth-client";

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
  beforeLoad: async () => {
    const session = await authClient.getSession();

    if (!session.data) {
      throw redirect({ to: "/login" });
    }

    return { session };
  },
});
