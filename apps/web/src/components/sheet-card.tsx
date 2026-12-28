import { Card } from "@bmc/ui/components/card";
import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

// A white card on the grey page, whose rows are split by hairlines or space. On a phone it
// runs edge to edge, with no box around it.
export const SheetCard = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <Card
    className={cn(
      "gap-0 py-0 max-md:-mx-5 max-md:rounded-none max-md:border-y max-md:shadow-none max-md:ring-0 sm:max-md:-mx-8",
      className
    )}
  >
    {children}
  </Card>
);
