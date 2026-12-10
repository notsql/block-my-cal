import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import z from "zod";

import { FrameDivider } from "@/components/frame-divider";
import { PageFrame } from "@/components/page-frame";
import { Wordmark } from "@/components/wordmark";
import { authClient } from "@/lib/auth-client";
import { AuthMode } from "@/lib/auth-mode";

import { LoginPanel } from "./-components/login-panel";

const LoginPage = () => {
  const { mode = AuthMode.SignIn } = Route.useSearch();

  return (
    <PageFrame>
      <header className="flex h-16 items-center px-4 sm:px-8">
        <Link to="/">
          <Wordmark />
        </Link>
      </header>
      <FrameDivider />
      <main className="bg-muted/50 flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:items-center sm:px-8 sm:py-16">
        <LoginPanel key={mode} mode={mode} />
      </main>
      <FrameDivider />
      <div aria-hidden="true" className="h-8" />
    </PageFrame>
  );
};

export const Route = createFileRoute("/login/")({
  ssr: false,
  validateSearch: z.object({
    mode: z.enum(AuthMode).optional().catch(undefined),
  }),
  beforeLoad: async () => {
    const session = await authClient.getSession();

    if (session.data) {
      throw redirect({ to: "/events" });
    }
  },
  head: () => ({ meta: [{ title: "Sign in · Block My Cal" }] }),
  component: LoginPage,
});
