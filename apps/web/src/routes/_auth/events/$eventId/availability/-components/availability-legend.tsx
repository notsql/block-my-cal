import { Checkbox } from "@bmc/ui/components/checkbox";
import { Label } from "@bmc/ui/components/label";
import { cn } from "@bmc/ui/lib/utils";
import type { PointerEvent } from "react";
import { useContext, useId } from "react";

import { EmailText } from "@/components/email-text";
import type { Range } from "@/components/timetable/ranges";

import { AvailabilityKey } from "./availability-key";
import type { Comparison } from "./compare-availability";
import type { ComparisonPerson } from "./comparison-person";
import { HoveredSlotContext } from "./hovered-slot";

// Who is being compared, and what the shades mean. Highlights who is free in the slot under the
// mouse and fades the rest, and previews the times of the person under it.
export const AvailabilityLegend = ({
  blocks,
  byDay,
  checked,
  onCheckedChange,
  onPreviewChange,
  people,
  previewId,
}: {
  // Each person's saved times, in the order of `people`.
  blocks: Range[][];
  // Who is free in each of the calendar's cells, by day.
  byDay: Comparison[];
  // Whether each person is being compared, in the order of `people`.
  checked: boolean[];
  onCheckedChange: (id: string, isChecked: boolean) => void;
  // The mouse has come over a person, or left them.
  onPreviewChange: (id: string | null) => void;
  people: ComparisonPerson[];
  // Whose times alone are on show.
  previewId: string | null;
}) => {
  const legendId = useId();
  const slot = useContext(HoveredSlotContext);
  const freePeople = slot === null ? undefined : byDay[slot.col]?.people;

  const changePreview = (event: PointerEvent, id: string | null) => {
    // A tap has no hover to end, so it would leave the calendar on one person.
    if (event.pointerType === "mouse") {
      onPreviewChange(id);
    }
  };

  return (
    <div className="shrink-0 border-b pb-3">
      <ul
        aria-label="Legend"
        // Scrolls by itself in the panel, where a long list would squeeze out the hours.
        className="flex flex-wrap gap-x-4 gap-y-2 px-5 py-3 text-xs sm:max-h-24 sm:overflow-y-auto sm:px-6"
      >
        {people.map(({ id, isEmail, name }, index) => {
          const checkboxId = `${legendId}-${id}`;
          const isFree = slot !== null && freePeople?.[index]?.[slot.row];

          return (
            <li
              // The ring pads the fill without moving anything.
              className={cn(
                "data-free:bg-primary/15 data-free:ring-primary/15 data-previewed:bg-muted data-previewed:ring-muted flex max-w-full items-start gap-1.5 data-free:rounded-sm data-free:ring-3 data-previewed:rounded-sm data-previewed:ring-3",
                slot !== null && !isFree && "opacity-40"
              )}
              data-free={isFree ? true : undefined}
              data-previewed={id === previewId ? true : undefined}
              key={id}
              onPointerEnter={(event) => changePreview(event, id)}
              onPointerLeave={(event) => changePreview(event, null)}
            >
              <Checkbox
                checked={checked[index] === true}
                // Keeps the area that takes a click short of the rows above and below.
                className="after:-inset-y-1"
                id={checkboxId}
                onCheckedChange={(isChecked) => onCheckedChange(id, isChecked)}
              />
              <Label
                className="min-w-0 gap-1 text-xs font-normal"
                htmlFor={checkboxId}
              >
                {isEmail ? (
                  <EmailText email={name} />
                ) : (
                  <span className="max-w-56 truncate" title={name}>
                    {name}
                  </span>
                )}
                {blocks[index]?.length === 0 ? (
                  <>
                    {" "}
                    <span className="text-muted-foreground shrink-0">
                      (no availability marked)
                    </span>
                  </>
                ) : null}
              </Label>
            </li>
          );
        })}
      </ul>
      <div className="px-5 sm:px-6">
        <AvailabilityKey />
      </div>
    </div>
  );
};
