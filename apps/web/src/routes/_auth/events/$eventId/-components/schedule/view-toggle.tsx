import { ToggleGroup, ToggleGroupItem } from "@bmc/ui/components/toggle-group";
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

  // Pressing the shown view again would unpress it; keep one view always on.
  const handleChange = (values: unknown[]) => {
    const [picked] = values;

    if (!isView(picked)) {
      return;
    }

    onChange(picked);
  };

  return (
    <ToggleGroup
      aria-label="View"
      onValueChange={handleChange}
      value={[value]}
      variant="outline"
    >
      <ToggleGroupItem
        aria-label={compact ? tableLabel : undefined}
        value={ScheduleView.Table}
      >
        <ListIcon aria-hidden="true" />
        {compact ? null : <span>{tableLabel}</span>}
      </ToggleGroupItem>
      <ToggleGroupItem
        aria-label={compact ? "Calendar" : undefined}
        value={ScheduleView.Calendar}
      >
        <CalendarDaysIcon aria-hidden="true" />
        {compact ? null : <span>Calendar</span>}
      </ToggleGroupItem>
    </ToggleGroup>
  );
};
