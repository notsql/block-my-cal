import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

import { ROW_BLOCK } from "./role-sketch-grid";

export const SketchBlock = ({
  row,
  className,
  children,
}: {
  row: number;
  className: string;
  children?: ReactNode;
}) => (
  <span
    className={cn(
      "absolute right-2 left-6 flex h-8 items-center justify-between rounded-sm px-2.5 text-xs font-medium tabular-nums",
      ROW_BLOCK[row],
      className
    )}
  >
    {children}
  </span>
);
