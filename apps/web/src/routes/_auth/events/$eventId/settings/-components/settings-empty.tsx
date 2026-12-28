import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@bmc/ui/components/empty";
import { cn } from "@bmc/ui/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// In place of a settings page's list when there is nothing to use on it: why, and what to do
// about it. It fills the rest of the sheet.
export const SettingsEmpty = ({
  action,
  className,
  hint,
  icon: Icon,
  title,
}: {
  action: ReactNode;
  className?: string;
  hint: string;
  icon: LucideIcon;
  title: string;
}) => (
  <Empty
    className={cn("rounded-none border-t border-solid px-5 py-16", className)}
  >
    <EmptyHeader>
      <EmptyMedia className="bg-card border" variant="icon">
        <Icon aria-hidden="true" />
      </EmptyMedia>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{hint}</EmptyDescription>
    </EmptyHeader>
    <EmptyContent>{action}</EmptyContent>
  </Empty>
);
