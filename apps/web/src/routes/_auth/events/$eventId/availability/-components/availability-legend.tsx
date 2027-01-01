import { Checkbox } from "@bmc/ui/components/checkbox";
import { Label } from "@bmc/ui/components/label";
import { cn } from "@bmc/ui/lib/utils";
import { useId } from "react";

import type { Range } from "@/components/timetable/ranges";

import type { ComparisonPerson } from "./comparison-person";
import { personCheckboxColour } from "./person-colour";

// Whose bars are whose, in the order of their lanes, and whether each is on show.
export const AvailabilityLegend = ({
  blocks,
  checked,
  onCheckedChange,
  people,
}: {
  // Each person's saved times, in the order of `people`.
  blocks: Range[][];
  // Whether each person is on show, in the order of `people`.
  checked: boolean[];
  onCheckedChange: (id: string, isChecked: boolean) => void;
  people: ComparisonPerson[];
}) => {
  const legendId = useId();

  return (
    <ul
      aria-label="Legend"
      // Scrolls by itself in the panel, where a long list would squeeze out the hours.
      className="flex shrink-0 flex-wrap gap-x-4 gap-y-2 border-b px-5 py-3 text-xs sm:max-h-24 sm:overflow-y-auto sm:px-6"
    >
      {people.map(({ id, name }, index) => {
        const checkboxId = `${legendId}-${id}`;

        return (
          <li className="flex max-w-full items-start gap-1.5" key={id}>
            <Checkbox
              checked={checked[index] === true}
              // Black reads on all eight colours, in light and dark. The area that takes a
              // click is kept short of the rows above and below.
              className={cn(
                "after:-inset-y-1 data-checked:text-black",
                personCheckboxColour(index)
              )}
              id={checkboxId}
              onCheckedChange={(isChecked) => onCheckedChange(id, isChecked)}
            />
            <Label
              className="block min-w-0 text-xs font-normal wrap-break-word"
              htmlFor={checkboxId}
            >
              {name}
              {blocks[index]?.length === 0 ? (
                <>
                  {" "}
                  <span className="text-muted-foreground">
                    (no availability marked)
                  </span>
                </>
              ) : null}
            </Label>
          </li>
        );
      })}
    </ul>
  );
};
