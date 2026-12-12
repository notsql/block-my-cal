import { createFileRoute } from "@tanstack/react-router";

import { AuthFrame } from "@/components/auth-frame";
import { signedInEmail } from "@/lib/signed-in-email";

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
  beforeLoad: async () => ({ signedInAs: await signedInEmail() }),
  head: () => ({ meta: [{ title: "Your invitation · Block My Cal" }] }),
  component: InvitePage,
});
