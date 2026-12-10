import { cn } from "@bmc/ui/lib/utils";
import { formatTime } from "@/lib/format";
import { GuestSketch } from "./guest-sketch";
import { HostSketch } from "./host-sketch";
import { OrganiserSketch } from "./organiser-sketch";

import { ROW_LINE, ROWS, SketchKind } from "./role-sketch-grid";

const SKETCH = {
  [SketchKind.Organiser]: OrganiserSketch,
  [SketchKind.Host]: HostSketch,
  [SketchKind.Guest]: GuestSketch,
};

// A three-hour slice of the timetable showing what one role does on it.
export const RoleSketch = ({ kind }: { kind: SketchKind }) => {
  const Sketch = SKETCH[kind];

  return (
    <div
      aria-hidden="true"
      className="bg-background relative h-30 w-full max-w-72 overflow-hidden rounded-lg border"
    >
      {ROWS.map((minutes, index) => (
        <span
          className={cn(
            "border-grid-line text-muted-foreground absolute inset-x-0 border-t pl-1.5 text-xs tabular-nums",
            ROW_LINE[index]
          )}
          key={minutes}
        >
          {formatTime(minutes).slice(0, 2)}
        </span>
      ))}
      <Sketch />
    </div>
  );
};
