import type { ReactNode } from "react";

// Where the parts of an event's bar go, shared by the bar and its outline.
export const EventBarFrame = ({
  actions,
  back,
  name,
  tabs,
}: {
  actions: ReactNode;
  back: ReactNode;
  name: ReactNode;
  tabs: ReactNode;
}) => (
  <header className="bg-background view-transition-app-bar sticky top-0 z-30 border-b">
    <div className="flex w-full flex-wrap items-center gap-x-2 px-3 sm:px-4">
      <div className="flex h-14 min-w-0 flex-1 items-center gap-2">
        {back}
        {name}
      </div>
      <div className="order-last w-full md:order-none md:w-auto">{tabs}</div>
      <div className="flex h-14 items-center justify-end gap-2 md:flex-1">
        {actions}
      </div>
    </div>
  </header>
);
