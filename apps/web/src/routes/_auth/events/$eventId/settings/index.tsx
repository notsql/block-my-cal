import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { SettingsForm } from "./-components/settings-form";

const SettingsPage = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );

  if (event === undefined) {
    return null;
  }

  return <SettingsForm event={event} />;
};

export const Route = createFileRoute("/_auth/events/$eventId/settings/")({
  component: SettingsPage,
});
