import { CardContent } from "@bmc/ui/components/card";
import type { ReactNode } from "react";

import { GuestCard } from "@/components/booking/guest-card";

import { StatusPanel } from "./status-panel";

// Why there is no booking to show, in the card it would have been in.
export const GuestNotice = ({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: string;
  title: string;
}) => (
  <GuestCard>
    <CardContent className="px-4 sm:px-8">
      <StatusPanel actions={action} description={children} title={title} />
    </CardContent>
  </GuestCard>
);
