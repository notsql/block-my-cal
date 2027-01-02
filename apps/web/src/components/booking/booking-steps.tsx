import { cn } from "@bmc/ui/lib/utils";

const MAX_LABELLED = 4;

const COLUMNS: Record<number, string> = {
  3: "grid grid-cols-3 gap-2",
  4: "grid grid-cols-4 gap-2",
};

const listClass = (count: number): string =>
  count > MAX_LABELLED
    ? "flex gap-1"
    : (COLUMNS[count] ?? "grid grid-cols-2 gap-2");

// How far along the booking is: one bar per step, filled up to the current one. Too many steps
// to label each leave only the current one's name, under the bars.
export const BookingSteps = ({
  current,
  labels,
}: {
  current: number;
  labels: string[];
}) => {
  const labelled = labels.length <= MAX_LABELLED;
  const steps = labels.map((label, index) => ({ index, label }));

  const list = (
    <ol aria-label="Steps" className={listClass(labels.length)}>
      {steps.map(({ index, label }) => (
        <li
          aria-current={index === current ? "step" : undefined}
          className={
            index === current
              ? "flex flex-1 flex-col gap-1.5 text-xs font-medium"
              : "text-muted-foreground flex flex-1 flex-col gap-1.5 text-xs"
          }
          // Two sections can share a title.
          key={index}
        >
          <span
            aria-hidden="true"
            className="bg-border h-1 overflow-hidden rounded-full"
          >
            <span
              className={cn(
                "bg-foreground ease-settle block h-full origin-left rounded-full transition-transform duration-500",
                index > current && "scale-x-0"
              )}
            />
          </span>
          <span
            className={labelled ? "line-clamp-2 wrap-break-word" : "sr-only"}
          >
            {label}
          </span>
        </li>
      ))}
    </ol>
  );

  if (labelled) {
    return list;
  }

  return (
    <div className="flex flex-col gap-1.5">
      {list}
      <p className="text-xs font-medium wrap-break-word tabular-nums">
        {`Step ${current + 1} of ${labels.length}: ${labels[current]}`}
      </p>
    </div>
  );
};
