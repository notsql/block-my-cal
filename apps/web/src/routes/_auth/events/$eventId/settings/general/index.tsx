import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { SettingsPage } from "../-components/settings-page";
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

  return <SettingsPage event={event} page="general" />;
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/general/"
)({
  component: GeneralSettingsPage,
});
