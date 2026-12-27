import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

// Shades an inline input while it is pointed at, past its text on every side. The shade is a
// layer of its own, so that it keeps its round corners as it fades.
export const InlineShade = ({
  children,
  startsShaded = false,
}: {
  children: ReactNode;
  // Fades away as the input appears, for one that opens where the person clicked.
  startsShaded?: boolean;
}) => (
  <div
    className={cn(
      "before:bg-foreground/5 relative before:pointer-events-none before:absolute before:-inset-1 before:rounded-sm before:opacity-0 before:transition-opacity before:duration-200 hover:before:opacity-100 has-focus-visible:before:opacity-0",
      startsShaded && "starting:before:opacity-100"
    )}
  >
    {children}
  </div>
);
