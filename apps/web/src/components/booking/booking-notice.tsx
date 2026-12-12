import type { ReactNode } from "react";

export const BookingNotice = ({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: string;
  title: string;
}) => (
  <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-6 text-center">
    <h2 className="text-base font-semibold">{title}</h2>
    <p className="text-muted-foreground text-sm">{children}</p>
    {action === undefined ? null : <div className="pt-3">{action}</div>}
  </div>
);
