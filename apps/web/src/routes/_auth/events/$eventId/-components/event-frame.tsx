import type { ReactNode } from "react";

import { AppHeader } from "@/components/app-header";

// Stands in for the event's own bar and page until there is an event to name.
export const EventFrame = ({ children }: { children: ReactNode }) => (
  <>
    <AppHeader />
    <main className="mx-auto w-full max-w-5xl px-5 pt-6 pb-10 sm:px-8">
      {children}
    </main>
  </>
);
