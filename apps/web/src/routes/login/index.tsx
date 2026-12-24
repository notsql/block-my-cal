import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { AuthFrame } from "@/components/auth-frame";
import { authClient } from "@/lib/auth-client";
import { AuthMode } from "@/lib/auth-mode";
import { redirectPath } from "@/lib/redirect-path";

import { LoginPanel } from "./-components/login-panel";

const LoginPage = () => {
  const {
    error,
    mode = AuthMode.SignIn,
    redirect: returnTo,
  } = Route.useSearch();

  return (
    <AuthFrame>
      <LoginPanel error={error} key={mode} mode={mode} redirect={returnTo} />
    </AuthFrame>
  );
};

export const Route = createFileRoute("/login/")({
  ssr: false,
  validateSearch: z.object({
    mode: z.enum(AuthMode).optional().catch(undefined),
    redirect: redirectPath.optional().catch(undefined),
    error: z.string().optional().catch(undefined),
  }),
  beforeLoad: async ({ search }) => {
    const session = await authClient.getSession();

    if (!session.data) {
      return;
    }

    if (search.redirect !== undefined) {
      throw redirect({ href: search.redirect });
    }

    throw redirect({ to: "/events" });
  },
  head: () => ({ meta: [{ title: "Sign in · notcal" }] }),
  component: LoginPage,
});
