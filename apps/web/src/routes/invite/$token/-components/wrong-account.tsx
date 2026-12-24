import { Button } from "@bmc/ui/components/button";
import { useNavigate } from "@tanstack/react-router";
import { MessageCard } from "@/components/message-card";
import { useSignOut } from "@/components/use-sign-out";
import { EventsLink } from "./events-link";

export const WrongAccount = ({
  signedInAs,
  token,
}: {
  signedInAs: string;
  token: string;
}) => {
  const navigate = useNavigate();
  const switchAccount = useSignOut(() => {
    navigate({ to: "/login", search: { redirect: `/invite/${token}` } });
  });

  return (
    <MessageCard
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
    </MessageCard>
  );
};
