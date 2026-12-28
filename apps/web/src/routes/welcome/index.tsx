import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { AuthFrame } from "@/components/auth-frame";
import { AuthLoading } from "@/components/auth-loading";
import { authClient } from "@/lib/auth-client";
import { hasName } from "@/lib/has-name";
import { nextPage } from "@/lib/next-page";
import { redirectPath } from "@/lib/redirect-path";

import { WelcomePanel } from "./-components/welcome-panel";

// Where somebody who signed up with an emailed code gives their name.
const WelcomePage = () => {
  const { redirect: returnTo } = Route.useSearch();

  return (
    <AuthFrame>
      <WelcomePanel redirect={returnTo} />
    </AuthFrame>
  );
};

export const Route = createFileRoute("/welcome/")({
  ssr: false,
  validateSearch: z.object({
    redirect: redirectPath.optional().catch(undefined),
  }),
  beforeLoad: async ({ search }) => {
    const session = await authClient.getSession();

    if (!session.data) {
      throw redirect({ to: "/login", search: { redirect: search.redirect } });
    }

    if (hasName(session.data.user)) {
      throw redirect(nextPage(search.redirect));
    }
  },
  head: () => ({ meta: [{ title: "Your name · notcal" }] }),
  pendingComponent: AuthLoading,
  component: WelcomePage,
});
