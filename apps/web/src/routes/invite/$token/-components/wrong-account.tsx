import { Button } from "@bmc/ui/components/button";
import { useNavigate } from "@tanstack/react-router";

import { authClient } from "@/lib/auth-client";
import { AuthMode } from "@/lib/auth-mode";

import { EventsLink } from "./events-link";
import { InviteCard } from "./invite-card";

export const WrongAccount = ({
  signedInAs,
  token,
}: {
  signedInAs: string;
  token: string;
}) => {
  const navigate = useNavigate();

  const switchAccount = () => {
    authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          navigate({
            to: "/login",
            search: { mode: AuthMode.SignIn, redirect: `/invite/${token}` },
          });
        },
      },
    });
  };

  return (
    <InviteCard
      description={
        <>
          You're signed in as{" "}
          <span className="text-foreground font-medium break-all">
            {signedInAs}
          </span>
          , but this invitation was sent to another address. Sign in with that
          address to join.
        </>
      }
      title="This invitation is for someone else"
    >
      <Button className="w-full" onClick={switchAccount}>
        Sign in with another account
      </Button>
      <EventsLink variant="ghost" />
    </InviteCard>
  );
};
