import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@bmc/ui/components/empty";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// In place of the guests when there are none to show: why, and what to do about it. From lg
// up it fills the rest of the sheet, ruled off from the toolbar. Narrower, it sits on the
// page.
export const ScheduleEmpty = ({
  action,
  hint,
  icon: Icon,
  title,
}: {
  action?: ReactNode;
  hint: string;
  icon: LucideIcon;
  title: string;
}) => (
  <Empty className="rounded-none px-4 py-16 lg:border-t lg:border-solid">
    <EmptyHeader>
      <EmptyMedia className="max-lg:bg-card" variant="icon">
        <Icon aria-hidden="true" />
      </EmptyMedia>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{hint}</EmptyDescription>
    </EmptyHeader>
    {action === undefined ? null : <EmptyContent>{action}</EmptyContent>}
  </Empty>
);
