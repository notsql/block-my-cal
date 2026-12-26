import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { SettingsPage } from "../-components/settings-page";

const InterviewsSettingsPage = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );

  if (event === undefined) {
    return null;
  }

  return <SettingsPage event={event} page="interviews" />;
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/interviews/"
)({
  component: InterviewsSettingsPage,
});
