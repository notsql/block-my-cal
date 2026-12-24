import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { SettingsBack } from "../-components/settings-back";
import { SettingsForm } from "../-components/settings-form";
import { useWideSettings } from "../-components/use-wide-settings";

// The phone's page for general settings. Wider, they are the settings index itself.
const GeneralSettingsPage = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );
  const wide = useWideSettings();

  if (wide) {
    return (
      <Navigate params={{ eventId }} replace to="/events/$eventId/settings" />
    );
  }

  if (event === undefined) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <SettingsBack eventId={eventId} />
      <div className="mb-4 flex flex-col gap-1">
        <h2 className="text-lg font-semibold">General</h2>
        <p className="text-muted-foreground text-sm">
          The event's name and dates, and how guests book.
        </p>
      </div>
      <SettingsForm event={event} />
    </div>
  );
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/general/"
)({
  component: GeneralSettingsPage,
});
