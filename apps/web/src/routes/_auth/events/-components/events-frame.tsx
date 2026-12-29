import type { ReactNode } from "react";

import { PageBackdrop } from "@/components/page-backdrop";
import { SheetCard } from "@/components/sheet-card";

// One white sheet, as on an event's own pages: the title and what to add, then the events.
export const EventsFrame = ({
  action,
  children,
}: {
  action?: ReactNode;
  children: ReactNode;
}) => (
  <>
    <PageBackdrop />
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 pt-6 pb-10 sm:px-8 md:pb-6">
      <SheetCard className="flex-1">
        <div className="flex min-h-21 items-center justify-between gap-4 px-5 py-6 sm:px-8">
          <h1 className="text-2xl font-semibold tracking-tight">My events</h1>
          {action}
        </div>
        {children}
      </SheetCard>
    </main>
  </>
);
