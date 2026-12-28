import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

import { SheetCard } from "../../-components/sheet-card";

// A settings page's own card on a phone. From md up it is part of the one sheet it shares
// with the side nav. Nothing is clipped, so save buttons can stick to the screen's bottom.
export const SettingsCard = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <SheetCard
    className={cn(
      "overflow-visible md:flex-1 md:rounded-none md:bg-transparent md:shadow-none md:ring-0",
      className
    )}
  >
    {children}
  </SheetCard>
);
