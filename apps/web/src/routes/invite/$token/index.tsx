import { createFileRoute, redirect } from "@tanstack/react-router";

import { AuthFrame } from "@/components/auth-frame";
import { AuthLoading } from "@/components/auth-loading";
import { hasName } from "@/lib/has-name";
import { signedInUser } from "@/lib/signed-in-user";

import { InvitePanel } from "./-components/invite-panel";

// Where an invitation email lands a new organiser or host.
const InvitePage = () => {
  const { token } = Route.useParams();
  const { signedInAs } = Route.useRouteContext();

  return (
    <AuthFrame>
      <InvitePanel signedInAs={signedInAs} token={token} />
    </AuthFrame>
  );
};

export const Route = createFileRoute("/invite/$token/")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const user = await signedInUser();

    // The page accepts the invitation by itself, and organisers see the name of whoever did.
    if (user !== null && !hasName(user)) {
      throw redirect({ to: "/welcome", search: { redirect: location.href } });
    }

    return { signedInAs: user?.email ?? null };
  },
  head: () => ({ meta: [{ title: "Your invitation · notcal" }] }),
  pendingComponent: AuthLoading,
  component: InvitePage,
});
