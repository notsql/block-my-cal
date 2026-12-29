import type { ReactNode } from "react";

import { PageBackdrop } from "@/components/page-backdrop";

// An event's bar over the page under it, on grey. The column is as tall as the screen, so a
// page's sheet can grow to fill what is left of it, reminder or not.
export const EventPage = ({
  bar,
  children,
}: {
  bar: ReactNode;
  children: ReactNode;
}) => (
  <>
    <PageBackdrop />
    {bar}
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 pt-6 pb-10 sm:px-8 md:pb-6">
      {children}
    </main>
  </>
);
