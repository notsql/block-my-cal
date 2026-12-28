import { Item, ItemContent, ItemGroup } from "@bmc/ui/components/item";
import { Skeleton } from "@bmc/ui/components/skeleton";

import { EVENT_LIST_CLASS, EVENT_ROW_CLASS } from "./event-list-classes";

const LOADING_ROWS = ["first", "second", "third"];

export const EventsLoading = () => (
  <ItemGroup
    aria-busy="true"
    aria-label="Loading events"
    className={EVENT_LIST_CLASS}
  >
    {LOADING_ROWS.map((row) => (
      <Item
        className={EVENT_ROW_CLASS}
        key={row}
        role="listitem"
        variant="outline"
      >
        <ItemContent className="gap-2">
          <Skeleton className="h-5 w-2/5" />
          <Skeleton className="h-4 w-3/5" />
        </ItemContent>
      </Item>
    ))}
  </ItemGroup>
);
