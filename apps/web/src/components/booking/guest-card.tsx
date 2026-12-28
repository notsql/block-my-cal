import { Card } from "@bmc/ui/components/card";
import type { ReactNode } from "react";

// The card a guest page sits in. On a phone it fills the frame edge to edge, so the
// timetable keeps every pixel of the width; from sm up it floats on the muted ground, as tall as
// what it holds.
// Visible overflow lets a form's bottom bar stick to the screen's bottom edge.
export const GuestCard = ({
  busy = false,
  children,
}: {
  busy?: boolean;
  children: ReactNode;
}) => (
  <Card
    aria-busy={busy ? true : undefined}
    className="-mx-4 -mt-8 -mb-16 max-w-2xl min-w-0 flex-1 gap-6 overflow-visible rounded-none py-8 shadow-none ring-0 sm:m-0 sm:w-full sm:flex-none sm:self-start sm:rounded-xl sm:shadow-xs sm:ring-1"
  >
    {children}
  </Card>
);
