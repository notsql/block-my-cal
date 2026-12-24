import type { ConnectorKind } from "@bmc/models/connector";
import { connectors } from "@bmc/models/connector";
import { MemberRole } from "@bmc/models/event-member";
import { buttonVariants } from "@bmc/ui/components/button";
import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";
import { cn } from "@bmc/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLinkIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { ConnectButton } from "./connect-button";
import { PROVIDER_NAMES } from "./connect-label";
import { ConnectorRow, ConnectorState } from "./connector-row";

interface ConnectorCopy {
  // What it does for the event once connected.
  connected: string;
  // Follows "Microsoft stopped accepting <account>, so".
  consequence: string;
  notConnected: string;
}

interface Linked {
  accountEmail: string | null;
  brokenAt: Date | null;
}

// Names the account, since another organiser may have linked theirs.
const describe = (
  linked: Linked | undefined,
  copy: ConnectorCopy,
  providerName: string
): string => {
  if (linked === undefined) {
    return copy.notConnected;
  }

  const account = linked.accountEmail ?? `the linked ${providerName} account`;

  if (linked.brokenAt !== null) {
    return `${providerName} stopped accepting ${account}, so ${copy.consequence} Reconnect to bring them up to date.`;
  }

  return `Connected to ${account}. ${copy.connected}`;
};

const stateOf = (linked: Linked | undefined): ConnectorState => {
  if (linked === undefined) {
    return ConnectorState.NotConnected;
  }

  if (linked.brokenAt !== null) {
    return ConnectorState.Broken;
  }

  return ConnectorState.Connected;
};

// Organisers only: the API refuses hosts, so they never see it.
export const LinkedConnector = ({
  copy,
  disabled = false,
  event,
  kind,
  openLink,
  returnPath,
}: {
  copy: ConnectorCopy;
  // The event cannot use it, so it can be disconnected but not connected.
  disabled?: boolean;
  event: EventDetail;
  kind: ConnectorKind;
  openLink?: { href: string; label: string };
  // The route beside this page that links the event once the provider sends them back.
  returnPath: string;
}) => {
  const { provider, scope, title } = connectors[kind];
  const providerName = PROVIDER_NAMES[provider];
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState(false);
  const organiser = event.role === MemberRole.Organiser;
  const { data: connections } = useQuery({
    ...orpc.connection.list.queryOptions({ input: { eventId: event.id } }),
    enabled: organiser,
  });
  const unlink = useMutation(
    orpc.connection.unlink.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.connection.list.key(),
        });
        toast.success(`${title} disconnected`);
      },
      onError: (error) => {
        toast.error(
          errorMessage(
            error,
            `We couldn't disconnect ${title}. Check your connection and try again.`
          )
        );
      },
    })
  );

  if (!organiser) {
    return null;
  }

  const linked = connections?.find((connection) => connection.kind === kind);
  const broken = linked !== undefined && linked.brokenAt !== null;
  const needsConnecting = linked === undefined || broken;

  const connect = async () => {
    setOpening(true);
    await authClient.linkSocial({
      provider,
      scopes: [scope],
      callbackURL: `${window.location.origin}/events/${event.id}/settings/connectors/${returnPath}`,
      errorCallbackURL: `${window.location.origin}/events/${event.id}/settings/connectors`,
    });
  };

  const disconnect = () => {
    unlink.mutate({ eventId: event.id, kind });
  };

  const action = needsConnecting ? (
    <ConnectButton
      broken={broken}
      disabled={disabled}
      kind={kind}
      onClick={connect}
      opening={opening}
    />
  ) : null;
  const open =
    needsConnecting || openLink === undefined ? null : (
      <a
        className={cn(buttonVariants({ variant: "outline" }))}
        href={openLink.href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {openLink.label}
        <ExternalLinkIcon aria-hidden="true" data-icon="inline-end" />
      </a>
    );

  return (
    <ConnectorRow
      actions={action ?? open}
      description={describe(linked, copy, providerName)}
      disabled={disabled}
      kind={kind}
      menu={
        linked === undefined ? undefined : (
          <DropdownMenuItem
            disabled={unlink.isPending}
            onClick={disconnect}
            variant="destructive"
          >
            {unlink.isPending ? "Disconnecting…" : "Disconnect"}
          </DropdownMenuItem>
        )
      }
      state={stateOf(linked)}
    />
  );
};
