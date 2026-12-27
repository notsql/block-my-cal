import { ConnectorKind } from "@bmc/models/connector";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";

import { errorMessage } from "@/lib/error-message";
import { client } from "@/utils/orpc";

import { PickSheet } from "./-components/pick-sheet";

const COULD_NOT_CONNECT =
  "We couldn't connect Google Sheets. Try connecting it again.";

const PickSheetPage = () => {
  const { eventId } = Route.useParams();

  return <PickSheet eventId={eventId} />;
};

// Where Google sends an organiser back once they grant Sheets access. For a new sheet it
// links the event and returns to its connectors either way; to choose one of theirs it
// stays, to open Google's picker.
export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/connectors/sheet/"
)({
  ssr: false,
  validateSearch: z.object({
    pick: z.boolean().optional().catch(undefined),
  }),
  beforeLoad: async ({ params: { eventId }, search }) => {
    if (search.pick) {
      return;
    }

    try {
      await client.connection.link({
        eventId,
        kind: ConnectorKind.GoogleSheets,
      });
      toast.success("Google Sheets connected");
    } catch (error) {
      toast.error(errorMessage(error, COULD_NOT_CONNECT));
    }

    throw redirect({
      to: "/events/$eventId/settings/connectors",
      params: { eventId },
      replace: true,
    });
  },
  component: PickSheetPage,
});
