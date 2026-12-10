import type { ReactNode } from "react";

export const StatusPanel = ({
  actions,
  children,
  description,
  title,
}: {
  actions?: ReactNode;
  children?: ReactNode;
  description: string;
  title: string;
}) => (
  <section aria-labelledby="status-heading" className="flex flex-col gap-5">
    <div className="flex flex-col gap-1">
      <h2 className="text-lg font-semibold" id="status-heading">
        {title}
      </h2>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
    {children}
    {actions === undefined ? null : (
      <div className="flex flex-wrap gap-3">{actions}</div>
    )}
  </section>
);
