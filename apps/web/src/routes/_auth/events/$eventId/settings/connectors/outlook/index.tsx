import { ConnectorKind } from "@bmc/models/connector";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { client } from "@/utils/orpc";

const COULD_NOT_CONNECT =
  "We couldn't connect Outlook Calendar. Try connecting it again.";

// Where Microsoft sends an organiser back once they grant calendar access: it links Outlook
// to the event, then returns to its connectors either way.
export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/connectors/outlook/"
)({
  ssr: false,
  beforeLoad: async ({ params: { eventId } }) => {
    try {
      await client.connection.link({
        eventId,
        kind: ConnectorKind.OutlookCalendar,
      });
      toast.success("Outlook Calendar connected");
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
