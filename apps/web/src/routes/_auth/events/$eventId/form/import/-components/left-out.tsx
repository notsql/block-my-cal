import type { SkippedItem } from "@bmc/models/imported-form";
import { useId } from "react";

// What the form has that notcal cannot take, and why.
export const LeftOut = ({ skipped }: { skipped: SkippedItem[] }) => {
  const id = useId();
  // Two can be the same in every way, so each goes by its place.
  const rows = skipped.map((item, index) => ({
    ...item,
    id: `${id}-${index}`,
  }));

  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-sm font-medium" id={id}>
        Left out
      </h4>
      <ul aria-labelledby={id} className="flex flex-col gap-2 text-sm">
        {rows.map((row) => (
          <li className="wrap-anywhere" key={row.id}>
            {row.label}
            <span className="text-muted-foreground block">{row.reason}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
