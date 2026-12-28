import { cn } from "@bmc/ui/lib/utils";

// What the grid's three cell looks mean; free cells wear the chosen teams' tint.
export const GridLegend = ({
  freeLabel = "Can book",
  tint,
}: {
  freeLabel?: string;
  tint: string;
}) => (
  <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
    {[
      { label: freeLabel, swatch: tint },
      { label: "Picked", swatch: "bg-primary" },
      { label: "Unavailable", swatch: "bg-foreground/10" },
    ].map(({ label, swatch }) => (
      <li className="flex items-center gap-1.5" key={label}>
        <span aria-hidden="true" className={cn("size-3 rounded-xs", swatch)} />
        {label}
      </li>
    ))}
  </ul>
);
