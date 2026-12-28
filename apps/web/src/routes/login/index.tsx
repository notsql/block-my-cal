import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { AuthFrame } from "@/components/auth-frame";
import { AuthLoading } from "@/components/auth-loading";
import { authClient } from "@/lib/auth-client";
import { nextPage } from "@/lib/next-page";
import { redirectPath } from "@/lib/redirect-path";

import { LoginPanel } from "./-components/login-panel";

const LoginPage = () => {
  const { error, redirect: returnTo } = Route.useSearch();

  return (
    <AuthFrame>
      <LoginPanel error={error} redirect={returnTo} />
    </AuthFrame>
  );
};

export const Route = createFileRoute("/login/")({
  ssr: false,
  validateSearch: z.object({
    redirect: redirectPath.optional().catch(undefined),
    error: z.string().optional().catch(undefined),
  }),
  beforeLoad: async ({ search }) => {
    const session = await authClient.getSession();

    if (session.data) {
      throw redirect(nextPage(search.redirect));
    }
  },
  head: () => ({ meta: [{ title: "Sign in · notcal" }] }),
  pendingComponent: AuthLoading,
  component: LoginPage,
});
