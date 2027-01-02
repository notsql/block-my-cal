import { cn } from "@bmc/ui/lib/utils";
import type { PointerEvent } from "react";
import { useContext } from "react";

import type { Range } from "@/components/timetable/ranges";

import type { Comparison } from "./compare-availability";
import type { ComparisonPerson } from "./comparison-person";
import { HoveredSlotContext } from "./hovered-slot";
import { PersonChip } from "./person-chip";

// Who is being compared. Highlights who is free in the slot hovered or tapped and fades the
// rest, and previews the times of the person under the mouse.
export const AvailabilityLegend = ({
  blocks,
  byDay,
  checked,
  className,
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
  className?: string;
  onCheckedChange: (id: string, isChecked: boolean) => void;
  // The mouse has come over a person, or left them.
  onPreviewChange: (id: string | null) => void;
  people: ComparisonPerson[];
  // Whose times alone are on show.
  previewId: string | null;
}) => {
  const slot = useContext(HoveredSlotContext);
  const freePeople = slot === null ? undefined : byDay[slot.col]?.people;

  const changePreview = (event: PointerEvent, id: string | null) => {
    // A tap has no hover to end, so it would leave the calendar on one person.
    if (event.pointerType === "mouse") {
      onPreviewChange(id);
    }
  };

  return (
    <ul
      aria-label="Legend"
      // A long list scrolls by itself, where it would squeeze out the hours.
      className={cn("flex flex-wrap gap-1.5 overflow-y-auto", className)}
    >
      {people.map((person, index) => {
        const { id } = person;
        const isChecked = checked[index] === true;
        const isFree =
          slot !== null &&
          isChecked &&
          freePeople?.[index]?.[slot.row] === true;

        return (
          <li
            className="flex max-w-full max-sm:shrink-0"
            data-free={isFree ? true : undefined}
            data-previewed={id === previewId ? true : undefined}
            key={id}
            onPointerEnter={(event) => changePreview(event, id)}
            onPointerLeave={(event) => changePreview(event, null)}
          >
            <PersonChip
              hasNoTimes={blocks[index]?.length === 0}
              isFaded={slot !== null && !isFree}
              isPreviewed={id === previewId}
              onPressedChange={(pressed) => onCheckedChange(id, pressed)}
              person={person}
              pressed={isChecked}
            />
          </li>
        );
      })}
    </ul>
  );
};
