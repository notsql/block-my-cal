import { LandingLine } from "./landing-line";
import type { Builder } from "./use-form-builder";

// A detail every guest gives, so there is nothing to change.
export const AlwaysAskedRow = ({
  drag,
  isLast = false,
  label,
}: {
  drag: Builder["drag"];
  // The form's own first question goes under it.
  isLast?: boolean;
  label: string;
}) => (
  <li
    className="text-muted-foreground relative flex items-center justify-between gap-3 px-5 py-2 sm:px-8 md:px-6"
    {...drag.placeProps(null)}
  >
    <span className="text-base font-medium">{label}</span>
    <span className="text-sm">Always asked</span>
    {isLast && drag.landsAfter(null) ? <LandingLine /> : null}
  </li>
);
