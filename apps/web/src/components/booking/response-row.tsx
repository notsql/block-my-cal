import type { ReactNode } from "react";

// What was asked, beside what the guest gave. A phone stacks the two.
export const ResponseRow = ({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) => (
  <div className="grid gap-x-6 gap-y-1 sm:grid-cols-3">
    <dt className="text-muted-foreground min-w-0 wrap-break-word">{label}</dt>
    <dd className="min-w-0 sm:col-span-2">{children}</dd>
  </div>
);
