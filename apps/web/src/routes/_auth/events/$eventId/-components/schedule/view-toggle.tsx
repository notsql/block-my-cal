import { Tabs, TabsList, TabsTrigger } from "@bmc/ui/components/tabs";
import { CalendarDaysIcon, ListIcon } from "lucide-react";

import { ScheduleView } from "./schedule-view";

const isView = (value: unknown): value is ScheduleView =>
  Object.values<unknown>(ScheduleView).includes(value);

// Compact, on a phone, it keeps only the icons, and the table view is named for the list
// it shows there.
export const ViewToggle = ({
  compact = false,
  onChange,
  value,
}: {
  compact?: boolean;
  onChange: (view: ScheduleView) => void;
  value: ScheduleView;
}) => {
  const tableLabel = compact ? "List" : "Table";

  const handleChange = (picked: unknown) => {
    if (!isView(picked)) {
      return;
    }

    onChange(picked);
  };

  return (
    <Tabs onValueChange={handleChange} value={value}>
      <TabsList aria-label="View">
        <TabsTrigger
          aria-label={compact ? tableLabel : undefined}
          value={ScheduleView.Table}
        >
          <ListIcon aria-hidden="true" />
          {compact ? null : <span>{tableLabel}</span>}
        </TabsTrigger>
        <TabsTrigger
          aria-label={compact ? "Calendar" : undefined}
          value={ScheduleView.Calendar}
        >
          <CalendarDaysIcon aria-hidden="true" />
          {compact ? null : <span>Calendar</span>}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
};
