import { AcceptInvite } from "./accept-invite";
import { SignedOutInvite } from "./signed-out-invite";

export const InvitePanel = ({
  signedInAs,
  token,
}: {
  signedInAs: string | null;
  token: string;
}) => {
  if (signedInAs === null) {
    return <SignedOutInvite token={token} />;
  }

  return <AcceptInvite signedInAs={signedInAs} token={token} />;
};
