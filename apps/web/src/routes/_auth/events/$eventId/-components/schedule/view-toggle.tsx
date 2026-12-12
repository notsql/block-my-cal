import { ToggleGroup, ToggleGroupItem } from "@bmc/ui/components/toggle-group";
import { CalendarDaysIcon, ListIcon } from "lucide-react";

import { ScheduleView } from "./schedule-view";

const isView = (value: unknown): value is ScheduleView =>
  Object.values<unknown>(ScheduleView).includes(value);

export const ViewToggle = ({
  onChange,
  value,
}: {
  onChange: (view: ScheduleView) => void;
  value: ScheduleView;
}) => {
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
      <ToggleGroupItem value={ScheduleView.Table}>
        <ListIcon aria-hidden="true" />
        Table
      </ToggleGroupItem>
      <ToggleGroupItem value={ScheduleView.Calendar}>
        <CalendarDaysIcon aria-hidden="true" />
        Calendar
      </ToggleGroupItem>
    </ToggleGroup>
  );
};
