import type { ConnectorKind } from "@bmc/models/connector";
import { MemberRole } from "@bmc/models/event-member";
import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ExternalLinkIcon } from "lucide-react";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { ConnectButton } from "./connect-button";
import { ConnectorRow, ConnectorState } from "./connector-row";
import { ConnectorRowLoading } from "./connector-row-loading";
import { DisconnectItem } from "./disconnect-item";
import type { ConnectorCopy, Linked } from "./linked-connector-status";
import { describeLinked } from "./linked-connector-status";
import { useConnectorLink } from "./use-connector-link";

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
  event,
  kind,
  openLink,
  returnPath,
}: {
  copy: ConnectorCopy;
  event: EventDetail;
  kind: ConnectorKind;
  openLink: {
    // Given the linked account's address, which may be unknown.
    hrefFor: (accountEmail: string | null) => string;
    label: string;
  };
  // The route beside this page that links the event once the provider sends them back.
  returnPath: string;
}) => {
  const organiser = event.role === MemberRole.Organiser;
  const { data: connections, isFetched } = useQuery({
    ...orpc.connection.list.queryOptions({ input: { eventId: event.id } }),
    enabled: organiser,
  });
  const { connect, disconnect, disconnecting, opening } = useConnectorLink({
    eventId: event.id,
    kind,
    returnPath,
  });

  if (!organiser) {
    return null;
  }

  // A failed load counts as fetched, so the row still offers to connect.
  if (!isFetched) {
    return <ConnectorRowLoading kind={kind} />;
  }

  const linked = connections?.find((connection) => connection.kind === kind);
  const broken = linked !== undefined && linked.brokenAt !== null;
  const needsConnecting = linked === undefined || broken;

  return (
    <ConnectorRow
      actions={
        needsConnecting ? (
          <ConnectButton
            broken={broken}
            kind={kind}
            onClick={connect}
            opening={opening}
          />
        ) : (
          <a
            className={cn(buttonVariants({ variant: "outline" }))}
            href={openLink.hrefFor(linked.accountEmail)}
            rel="noopener noreferrer"
            target="_blank"
          >
            {openLink.label}
            <ExternalLinkIcon aria-hidden="true" data-icon="inline-end" />
          </a>
        )
      }
      description={describeLinked(linked, copy, kind)}
      kind={kind}
      menu={
        linked === undefined ? undefined : (
          <DisconnectItem
            disconnecting={disconnecting}
            onDisconnect={disconnect}
          />
        )
      }
      state={stateOf(linked)}
    />
  );
};
