import { createFileRoute } from "@tanstack/react-router";

import { AuthFrame } from "@/components/auth-frame";
import { authClient } from "@/lib/auth-client";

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
  beforeLoad: async () => {
    const session = await authClient.getSession();

    return { signedInAs: session.data?.user.email ?? null };
  },
  head: () => ({ meta: [{ title: "Your invitation · Block My Cal" }] }),
  component: InvitePage,
});
