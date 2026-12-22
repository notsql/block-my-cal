import { ConnectorKind } from "@bmc/models/connector";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { client } from "@/utils/orpc";

const COULD_NOT_CONNECT =
  "We couldn't connect Google Meet. Try connecting it again.";

// Where Google sends an organiser back once they let notcal make calls: it links Google Meet
// to the event, then returns to its connectors either way.
export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/connectors/meet/"
)({
  ssr: false,
  beforeLoad: async ({ params: { eventId } }) => {
    try {
      await client.connection.link({
        eventId,
        kind: ConnectorKind.GoogleMeet,
      });
      toast.success("Google Meet connected");
    } catch (error) {
      toast.error(errorMessage(error, COULD_NOT_CONNECT));
    }

    throw redirect({
      to: "/events/$eventId/settings/connectors",
      params: { eventId },
      replace: true,
    });
  },
});
