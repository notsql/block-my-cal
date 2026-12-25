import type { ConnectorKind } from "@bmc/models/connector";
import { connectors } from "@bmc/models/connector";
import { Badge } from "@bmc/ui/components/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { Spinner } from "@bmc/ui/components/spinner";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ConnectorLogo } from "./connector-logo";
import { ConnectorMenu } from "./connector-menu";
import { NeedsReconnectingBadge } from "./needs-reconnecting-badge";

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
    return <NeedsReconnectingBadge />;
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
  kind,
  menu,
  pendingLabel = "Setting up",
  state,
}: {
  actions: ReactNode;
  description: string;
  kind: ConnectorKind;
  menu?: ReactNode;
  pendingLabel?: string;
  state: ConnectorState;
}) => {
  const { title } = connectors[kind];

  return (
    <Item
      className="rounded-none border-x-0 border-t-0 px-5 py-4 last:border-b-0 md:rounded-xl md:border md:last:border-b"
      render={<li />}
      variant="outline"
    >
      <ConnectorLogo kind={kind} />
      <ItemContent className="min-w-0">
        <ItemTitle className="flex-wrap">
          <h3 className="font-semibold tracking-tight">{title}</h3>
          <StateBadge pendingLabel={pendingLabel} state={state} />
        </ItemTitle>
        <ItemDescription className="line-clamp-none text-pretty">
          {description}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="basis-full justify-end md:basis-auto">
        <div className="flex flex-1 flex-wrap justify-end gap-2">{actions}</div>
        {menu === undefined ? null : (
          <ConnectorMenu title={title}>{menu}</ConnectorMenu>
        )}
      </ItemActions>
    </Item>
  );
};
