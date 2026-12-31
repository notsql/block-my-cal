import { cn } from "@bmc/ui/lib/utils";
import { CheckIcon } from "lucide-react";

import { useFormat } from "@/components/use-format";

import { cellLine, cellWidth } from "./hour-columns";
import { NameHeading } from "./name-heading";

// When everybody is free at once, pinned under the hours while the people scroll.
export const EveryoneRow = ({
  cell,
  free,
  note,
  starts,
}: {
  cell: number;
  free: boolean[];
  note?: string;
  starts: number[];
}) => {
  const { formatTime } = useFormat();

  return (
    <tr>
      <NameHeading
        className="bg-muted border-b-border top-9 z-20 h-12"
        name="Everyone"
        note={note}
      />
      {starts.map((start, index) => (
        <td
          aria-label={`Everyone, ${formatTime(start)} to ${formatTime(start + cell)}, ${free[index] ? "free" : "not free"}`}
          className={cn(
            "bg-muted border-b-border sticky top-9 z-10 border-b p-0",
            cellLine(start),
            cellWidth(cell)
          )}
          key={start}
        >
          {free[index] ? (
            <CheckIcon
              aria-hidden="true"
              className="text-primary mx-auto size-4"
            />
          ) : null}
        </td>
      ))}
    </tr>
  );
};
