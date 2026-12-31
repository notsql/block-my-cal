import { cn } from "@bmc/ui/lib/utils";

// The head of a person's row, pinned at the left while the hours scroll under it.
export const NameHeading = ({
  className,
  name,
  note,
}: {
  className?: string;
  name: string;
  // Under the name, if there is anything to say.
  note?: string;
}) => (
  <th
    className={cn(
      "border-r-border sticky left-0 border-r border-b p-0 text-left font-medium",
      className
    )}
    scope="row"
  >
    <div className="w-28 py-1 pr-2 pl-5 sm:w-48 sm:pl-6">
      <span className="block truncate" title={name}>
        {name}
      </span>
      {note === undefined ? null : (
        <span className="text-muted-foreground block text-xs font-normal tabular-nums">
          {note}
        </span>
      )}
    </div>
  </th>
);
