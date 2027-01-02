import { Skeleton } from "@bmc/ui/components/skeleton";

import { SettingsCard } from "./settings-card";
import { SettingsHeader } from "./settings-header";
import type { SettingsTitle } from "./settings-title-class";
import { useWideSettings } from "./use-wide-settings";

// A settings page while its list loads. A phone has the heading from the start, for the
// title of the row that opened it to move to.
export const SettingsLoading = ({
  description,
  eventId,
  title,
}: {
  description: string;
  eventId: string;
  title: SettingsTitle;
}) => {
  const wide = useWideSettings();

  if (wide) {
    return <Skeleton className="h-64 md:m-8" />;
  }

  return (
    <SettingsCard>
      <SettingsHeader
        description={description}
        eventId={eventId}
        title={title}
      />
      <Skeleton className="h-64 rounded-none" />
    </SettingsCard>
  );
};
