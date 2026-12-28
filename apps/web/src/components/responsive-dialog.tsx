import { Dialog } from "@bmc/ui/components/dialog";
import { Drawer } from "@bmc/ui/components/drawer";
import type { ReactNode } from "react";

import { useWideTimetable } from "@/components/timetable/use-wide-timetable";

// A dialog that a phone shows as a sheet from the bottom of the screen. The trigger, title and
// the rest inside are the dialog's own: a drawer shares its context.
export const ResponsiveDialog = ({
  children,
  onOpenChange,
  open,
}: {
  children: ReactNode;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
}) => {
  const Root = useWideTimetable() ? Dialog : Drawer;

  return (
    <Root onOpenChange={onOpenChange} open={open}>
      {children}
    </Root>
  );
};
