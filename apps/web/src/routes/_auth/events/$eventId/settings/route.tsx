import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SheetCard } from "@/components/sheet-card";
import { orpc } from "@/utils/orpc";
import { SettingsNav } from "./-components/settings-nav";
import { SettingsOutline } from "./-components/settings-outline";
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
    <SheetCard className="flex-1 overflow-visible">
      <div className="grid flex-1 grid-cols-12">
        <aside className="col-span-3 border-r p-4">
          {/* Stays under the event bar while a long page scrolls. */}
          <div className="sticky top-18">
            <SettingsNav event={event} />
          </div>
        </aside>
        <div className="col-span-9 flex min-w-0 flex-col">
          <Outlet />
        </div>
      </div>
    </SheetCard>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/settings")({
  pendingComponent: SettingsOutline,
  component: SettingsLayout,
});
