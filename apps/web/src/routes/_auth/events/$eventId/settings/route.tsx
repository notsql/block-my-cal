import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { SettingsNav } from "./-components/settings-nav";
import { useWideSettings } from "./-components/use-wide-settings";

const SettingsLayout = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );
  const wide = useWideSettings();

  if (event === undefined) {
    return null;
  }

  // A phone drills in from the settings list instead of keeping a nav beside the page.
  if (!wide) {
    return <Outlet />;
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
