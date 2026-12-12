import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { SettingsNav } from "./-components/settings-nav";

const SettingsLayout = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );

  if (event === undefined) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:gap-10">
      <aside className="md:col-span-3">
        <SettingsNav event={event} />
      </aside>
      <div className="min-w-0 md:col-span-9">
        <Outlet />
      </div>
    </div>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/settings")({
  component: SettingsLayout,
});
