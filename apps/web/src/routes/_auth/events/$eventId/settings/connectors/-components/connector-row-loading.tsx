import type { ConnectorKind } from "@bmc/models/connector";
import { connectors } from "@bmc/models/connector";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@bmc/ui/components/item";
import { Skeleton } from "@bmc/ui/components/skeleton";

import { ConnectorLogo } from "./connector-logo";

// A ConnectorRow's outline until it is known whether the service is connected.
export const ConnectorRowLoading = ({ kind }: { kind: ConnectorKind }) => (
  <Item
    aria-busy="true"
    className="rounded-none border-x-0 border-t-0 px-5 py-4 last:border-b-0 sm:px-8"
    render={<li />}
    variant="outline"
  >
    <ConnectorLogo kind={kind} />
    <ItemContent className="min-w-0">
      <ItemTitle className="flex-wrap">
        <h3 className="font-semibold tracking-tight">
          {connectors[kind].title}
        </h3>
      </ItemTitle>
      {/* The slot lines the logo up as a real description does, but a <p> can't hold skeletons. */}
      <div
        className="flex flex-col gap-1.5 py-0.5"
        data-slot="item-description"
      >
        <Skeleton className="h-4 w-full max-w-md" />
        <Skeleton className="h-4 w-2/3 max-w-xs" />
      </div>
    </ItemContent>
    <ItemActions className="basis-full justify-end md:basis-auto">
      <Skeleton className="h-9 w-24" />
    </ItemActions>
  </Item>
);
