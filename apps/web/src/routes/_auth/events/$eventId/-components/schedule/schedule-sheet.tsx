import type { ReactNode } from "react";

import { SheetCard } from "@/components/sheet-card";

const HEADING_ID = "schedule-heading";

// The Responses tab: from lg up one titled sheet, its controls and guests all inside it.
// Narrower, its parts sit on the page, and the tab alone names them for those who can see it.
export const ScheduleSheet = ({
  children,
  wide,
}: {
  children: ReactNode;
  wide: boolean;
}) => {
  if (wide) {
    return (
      <section aria-labelledby={HEADING_ID} className="flex flex-1 flex-col">
        {/* Nothing is clipped, so the toolbar can stick under the event bar. */}
        <SheetCard className="flex-1 overflow-visible">
          <h2
            className="px-6 pt-6 pb-2 text-2xl font-semibold tracking-tight"
            id={HEADING_ID}
          >
            Responses
          </h2>
          {children}
        </SheetCard>
      </section>
    );
  }

  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-4">
      <h2 className="sr-only" id={HEADING_ID}>
        Responses
      </h2>
      {children}
    </section>
  );
};
