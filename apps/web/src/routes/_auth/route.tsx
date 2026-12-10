import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
} from "@tanstack/react-router";

import UserMenu from "@/components/user-menu";
import { Wordmark } from "@/components/wordmark";
import { authClient } from "@/lib/auth-client";

const AuthLayout = () => (
  <div className="flex min-h-svh flex-col">
    <header className="border-border border-b">
      <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-5 sm:px-8">
        <Link to="/events">
          <Wordmark />
        </Link>
        <UserMenu />
      </div>
    </header>
    <Outlet />
  </div>
);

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
