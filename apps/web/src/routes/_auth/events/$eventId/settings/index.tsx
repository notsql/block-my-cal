import { FieldSeparator } from "@bmc/ui/components/field";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { DeleteEvent } from "./-components/delete-event";
import { SettingsForm } from "./-components/settings-form";

const SettingsPage = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );

  if (event === undefined) {
    return null;
  }

  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <SettingsForm event={event} />
      <FieldSeparator />
      <DeleteEvent event={event} />
    </div>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/settings/")({
  component: SettingsPage,
});
