import { Badge } from "@bmc/ui/components/badge";
import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { Spinner } from "@bmc/ui/components/spinner";
import type { LucideIcon } from "lucide-react";
import { CheckIcon, EllipsisIcon, TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";

export const ConnectorState = {
  Broken: "broken",
  Connected: "connected",
  NotConnected: "not-connected",
  Pending: "pending",
} as const;

export type ConnectorState =
  (typeof ConnectorState)[keyof typeof ConnectorState];

const StateBadge = ({
  pendingLabel,
  state,
}: {
  pendingLabel: string;
  state: ConnectorState;
}) => {
  if (state === ConnectorState.Connected) {
    return (
      <Badge>
        <CheckIcon aria-hidden="true" data-icon="inline-start" />
        Connected
      </Badge>
    );
  }

  if (state === ConnectorState.Broken) {
    return (
      <Badge variant="destructive">
        <TriangleAlertIcon aria-hidden="true" data-icon="inline-start" />
        Needs reconnecting
      </Badge>
    );
  }

  if (state === ConnectorState.Pending) {
    return (
      <Badge variant="secondary">
        <Spinner aria-hidden="true" data-icon="inline-start" />
        {pendingLabel}
      </Badge>
    );
  }

  return null;
};

// One service this event can hand its meetings to: what it is, whether it is linked, and
// what to do next. Rarer and destructive actions wait in the options menu.
export const ConnectorCard = ({
  actions,
  description,
  icon: Icon,
  menu,
  pendingLabel = "Setting up",
  state,
  title,
}: {
  actions: ReactNode;
  description: string;
  icon: LucideIcon;
  menu?: ReactNode;
  pendingLabel?: string;
  state: ConnectorState;
  title: string;
}) => (
  <li className="bg-card flex flex-col gap-4 rounded-xl border p-5">
    <div className="flex items-start justify-between gap-3">
      <div className="bg-muted text-foreground flex size-11 shrink-0 items-center justify-center rounded-lg border">
        <Icon aria-hidden="true" className="size-5" />
      </div>
      <StateBadge pendingLabel={pendingLabel} state={state} />
    </div>
    <div className="flex flex-col gap-1.5">
      <h3 className="font-semibold tracking-tight">{title}</h3>
      <p className="text-muted-foreground text-sm text-pretty">{description}</p>
    </div>
    <div className="mt-auto flex items-center gap-2 border-t pt-4">
      <div className="flex flex-1 flex-wrap gap-2">{actions}</div>
      {menu === undefined ? null : (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                aria-label={`${title} options`}
                size="icon"
                variant="ghost"
              />
            }
          >
            <EllipsisIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            {menu}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  </li>
);
