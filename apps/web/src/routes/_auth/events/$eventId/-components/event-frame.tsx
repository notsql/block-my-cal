import type { ReactNode } from "react";

import { AppHeader } from "@/components/app-header";
import UserMenu from "@/components/user-menu";

// Stands in for the event's own bar and page when there is no event to name.
export const EventFrame = ({ children }: { children: ReactNode }) => (
  <>
    <AppHeader>
      <UserMenu />
    </AppHeader>
    <main className="mx-auto w-full max-w-5xl px-5 pt-6 pb-10 sm:px-8">
      {children}
    </main>
  </>
);
