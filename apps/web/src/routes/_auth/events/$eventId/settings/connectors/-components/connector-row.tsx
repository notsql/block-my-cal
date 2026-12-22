import { Badge } from "@bmc/ui/components/badge";
import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@bmc/ui/components/item";
import { Spinner } from "@bmc/ui/components/spinner";
import { cn } from "@bmc/ui/lib/utils";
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

// One service this event can hand its meetings to: a line of the list on a phone, its own
// card from md up. It says what the service is, whether it is linked, and what to do next.
// Rarer and destructive actions wait in the options menu.
export const ConnectorRow = ({
  actions,
  description,
  disabled = false,
  icon: Icon,
  menu,
  pendingLabel = "Setting up",
  state,
  title,
}: {
  actions: ReactNode;
  description: string;
  // Greys the row out; its options menu still works.
  disabled?: boolean;
  icon: LucideIcon;
  menu?: ReactNode;
  pendingLabel?: string;
  state: ConnectorState;
  title: string;
}) => (
  <Item
    className="rounded-none border-x-0 border-t-0 px-5 py-4 last:border-b-0 md:rounded-xl md:border md:last:border-b"
    render={<li />}
    variant="outline"
  >
    <ItemMedia
      className={cn(
        "bg-muted hidden size-9 rounded-md border md:flex",
        disabled && "opacity-50"
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
    </ItemMedia>
    <ItemContent className={cn("min-w-0", disabled && "opacity-50")}>
      <ItemTitle className="flex-wrap">
        <h3 className="font-semibold tracking-tight">{title}</h3>
        <StateBadge pendingLabel={pendingLabel} state={state} />
      </ItemTitle>
      <ItemDescription className="line-clamp-none text-pretty">
        {description}
      </ItemDescription>
    </ItemContent>
    <ItemActions className="basis-full justify-end md:basis-auto">
      <div className="flex flex-1 flex-wrap gap-2 md:justify-end">
        {actions}
      </div>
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
    </ItemActions>
  </Item>
);
