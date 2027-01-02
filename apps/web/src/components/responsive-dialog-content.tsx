import { Button } from "@bmc/ui/components/button";
import { DialogContent } from "@bmc/ui/components/dialog";
import {
  DrawerClose,
  DrawerContent,
  DrawerSwipeHandle,
} from "@bmc/ui/components/drawer";
import { cn } from "@bmc/ui/lib/utils";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";

import { MODAL_WIDTH } from "@/components/modal-width";
import { SmoothHeight } from "@/components/smooth-height";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";

// What a ResponsiveDialog holds, scrolling when it is taller than the screen.
export const ResponsiveDialogContent = ({
  children,
}: {
  children: ReactNode;
}) => {
  const wide = useWideTimetable();

  if (wide) {
    return (
      <DialogContent className={cn("max-h-dvh overflow-y-auto", MODAL_WIDTH)}>
        <SmoothHeight className="grid grid-cols-1 gap-6">
          {children}
        </SmoothHeight>
      </DialogContent>
    );
  }

  return (
    <DrawerContent>
      <DrawerSwipeHandle className="group-data-[swipe-axis=y]/drawer-popup:after:h-1 group-data-[swipe-axis=y]/drawer-popup:after:w-10" />
      <div className="pb-sheet-bottom relative grid min-h-0 grid-cols-1 gap-6 overflow-y-auto overscroll-contain px-6 pt-5">
        <SmoothHeight className="grid grid-cols-1 gap-6">
          {children}
        </SmoothHeight>
        <DrawerClose
          render={
            <Button
              className="absolute top-3 right-4"
              size="icon-sm"
              variant="ghost"
            />
          }
        >
          <XIcon aria-hidden="true" />
          <span className="sr-only">Close</span>
        </DrawerClose>
      </div>
    </DrawerContent>
  );
};
