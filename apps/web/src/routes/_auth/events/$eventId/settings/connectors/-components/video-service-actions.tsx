import { connectors } from "@bmc/models/connector";
import { ItemActions } from "@bmc/ui/components/item";
import { cn } from "@bmc/ui/lib/utils";
import type { KeyboardEvent } from "react";

import { ConnectButton } from "./connect-button";
import { ConnectorMenu } from "./connector-menu";
import { DisconnectItem } from "./disconnect-item";
import { useConnectorLink } from "./use-connector-link";
import type { VideoService } from "./video-choices";

// The radio group picks the next option on any arrow key pressed inside it, including the
// one that opens the menu. Other keys carry on, since Escape has to reach the menu.
const keepArrowKeys = (event: KeyboardEvent) => {
  if (event.key.startsWith("Arrow")) {
    event.stopPropagation();
  }
};

export const VideoServiceActions = ({
  disabled,
  eventId,
  service: { kind, linked, returnPath },
}: {
  // The event has no video calls, so it can be disconnected but not connected.
  disabled: boolean;
  eventId: string;
  service: VideoService;
}) => {
  const { connect, disconnect, disconnecting, opening } = useConnectorLink({
    eventId,
    kind,
    returnPath,
  });
  const broken = linked !== undefined && linked.brokenAt !== null;
  const needsConnecting = linked === undefined || broken;

  return (
    <ItemActions
      className={cn(
        "justify-end pr-3",
        needsConnecting && "basis-full pb-3 md:basis-auto md:pb-0"
      )}
      onKeyDown={keepArrowKeys}
    >
      {needsConnecting ? (
        <ConnectButton
          broken={broken}
          disabled={disabled}
          kind={kind}
          onClick={connect}
          opening={opening}
        />
      ) : null}
      {linked === undefined ? null : (
        <ConnectorMenu title={connectors[kind].title}>
          <DisconnectItem
            disconnecting={disconnecting}
            onDisconnect={disconnect}
          />
        </ConnectorMenu>
      )}
    </ItemActions>
  );
};
