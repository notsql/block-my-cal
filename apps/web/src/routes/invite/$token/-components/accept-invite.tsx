import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { ORPCError } from "@orpc/client";
import { useQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { MessageCard } from "@/components/message-card";
import { orpc } from "@/utils/orpc";
import { EventsLink } from "./events-link";
import { SignedOutInvite } from "./signed-out-invite";
import { WrongAccount } from "./wrong-account";

export const AcceptInvite = ({
  signedInAs,
  token,
}: {
  signedInAs: string;
  token: string;
}) => {
  // Accepting spends the token, so it runs once and never refetches by itself.
  const accepted = useQuery({
    ...orpc.eventMember.acceptInvite.queryOptions({ input: { token } }),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    meta: { showsOwnError: true },
  });
  const { error } = accepted;

  const retry = () => {
    accepted.refetch();
  };

  if (accepted.data !== undefined) {
    return (
      <Navigate
        params={{ eventId: accepted.data.eventId }}
        replace
        to="/events/$eventId"
      />
    );
  }

  // The session ended after the page loaded, so they sign in again.
  if (error instanceof ORPCError && error.code === "UNAUTHORIZED") {
    return <SignedOutInvite token={token} />;
  }

  if (error instanceof ORPCError && error.code === "FORBIDDEN") {
    return <WrongAccount signedInAs={signedInAs} token={token} />;
  }

  if (error instanceof ORPCError && error.code === "NOT_FOUND") {
    return (
      <MessageCard
        description="It may have been used already, or the organiser may have withdrawn it. Ask them to send you a new one."
        title="This invitation no longer works"
      >
        <EventsLink />
      </MessageCard>
    );
  }

  if (error !== null) {
    return (
      <MessageCard
        description="Check your connection and try again."
        title="We couldn't reach Block My Cal"
      >
        <Button className="w-full" onClick={retry}>
          Try again
        </Button>
      </MessageCard>
    );
  }

  return (
    <MessageCard
      description={
        <span className="flex items-center gap-2">
          <Spinner />
          Adding you to the event…
        </span>
      }
      title="Joining the event"
    />
  );
};
