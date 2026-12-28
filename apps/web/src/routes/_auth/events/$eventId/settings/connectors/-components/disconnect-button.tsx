import { connectors } from "@bmc/models/connector";
import { Button } from "@bmc/ui/components/button";
import { UnplugIcon } from "lucide-react";

import { useConnectorLink } from "./use-connector-link";
import type { VideoService } from "./video-choices";

// Names its service, as it sits away from the service's own option.
export const DisconnectButton = ({
  eventId,
  service: { kind, returnPath },
}: {
  eventId: string;
  service: VideoService;
}) => {
  const { disconnect, disconnecting } = useConnectorLink({
    eventId,
    kind,
    returnPath,
  });
  const { title } = connectors[kind];

  return (
    <Button
      disabled={disconnecting}
      onClick={disconnect}
      type="button"
      variant="outline"
    >
      <UnplugIcon aria-hidden="true" data-icon="inline-start" />
      {disconnecting ? `Disconnecting ${title}…` : `Disconnect ${title}`}
    </Button>
  );
};
