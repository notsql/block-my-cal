import { Checkbox } from "@bmc/ui/components/checkbox";
import { Label } from "@bmc/ui/components/label";
import { useId } from "react";

import { EmailText } from "@/components/email-text";
import type { Range } from "@/components/timetable/ranges";

import { AvailabilityKey } from "./availability-key";
import type { ComparisonPerson } from "./comparison-person";

// Who is being compared, and what the shades mean.
export const AvailabilityLegend = ({
  blocks,
  checked,
  onCheckedChange,
  people,
}: {
  // Each person's saved times, in the order of `people`.
  blocks: Range[][];
  // Whether each person is being compared, in the order of `people`.
  checked: boolean[];
  onCheckedChange: (id: string, isChecked: boolean) => void;
  people: ComparisonPerson[];
}) => {
  const legendId = useId();

  return (
    <div className="shrink-0 border-b pb-3">
      <ul
        aria-label="Legend"
        // Scrolls by itself in the panel, where a long list would squeeze out the hours.
        className="flex flex-wrap gap-x-4 gap-y-2 px-5 py-3 text-xs sm:max-h-24 sm:overflow-y-auto sm:px-6"
      >
        {people.map(({ id, isEmail, name }, index) => {
          const checkboxId = `${legendId}-${id}`;

          return (
            <li className="flex max-w-full items-start gap-1.5" key={id}>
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
