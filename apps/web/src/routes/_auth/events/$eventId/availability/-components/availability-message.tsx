import { Empty, EmptyDescription } from "@bmc/ui/components/empty";
import type { ReactNode } from "react";

// In place of the timetable when there is none to show, on white to the foot of the page.
export const AvailabilityMessage = ({ children }: { children: ReactNode }) => (
  <Empty className="max-sm:bg-card rounded-none border-t border-solid max-sm:-mx-5 max-sm:-mb-10 max-sm:w-auto">
    <EmptyDescription>{children}</EmptyDescription>
  </Empty>
);
