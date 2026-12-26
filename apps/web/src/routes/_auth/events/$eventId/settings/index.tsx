import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { SettingsMenu } from "./-components/settings-menu";
import { SettingsPage } from "./-components/settings-page";
import { useWideSettings } from "./-components/use-wide-settings";

const SettingsIndex = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );
  const wide = useWideSettings();

  if (event === undefined) {
    return null;
  }

  // A phone opens on the list of settings pages; General has its own page there.
  if (!wide) {
    return <SettingsMenu event={event} />;
  }

  return <SettingsPage event={event} page="general" />;
};

export const Route = createFileRoute("/_auth/events/$eventId/settings/")({
  component: SettingsIndex,
});
