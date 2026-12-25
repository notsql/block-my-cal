import type { ConnectorKind } from "@bmc/models/connector";
import { connectors } from "@bmc/models/connector";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

// Links a service to the event through its provider's page, and unlinks it again.
export const useConnectorLink = ({
  eventId,
  kind,
  returnPath,
}: {
  eventId: string;
  kind: ConnectorKind;
  // The route beside this page that links the event once the provider sends them back.
  returnPath: string;
}) => {
  const { provider, scope, title } = connectors[kind];
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState(false);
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

  const connect = async () => {
    setOpening(true);
    await authClient.linkSocial({
      provider,
      scopes: [scope],
      callbackURL: `${window.location.origin}/events/${eventId}/settings/connectors/${returnPath}`,
      errorCallbackURL: `${window.location.origin}/events/${eventId}/settings/connectors`,
    });
  };

  const disconnect = () => {
    unlink.mutate({ eventId, kind });
  };

  return { connect, disconnect, disconnecting: unlink.isPending, opening };
};
