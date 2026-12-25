import { FilterMenu } from "./filter-menu";
import { GuestSearch } from "./guest-search";
import { InviteGuestDialog } from "./invite-guest-dialog";
import type { RowFilter, RowSort } from "./schedule-rows";
import { ScheduleView } from "./schedule-view";
import { SortMenu } from "./sort-menu";
import { ViewToggle } from "./view-toggle";

// The narrow schedule's controls: inviting first, then, once there are guests, search
// across the width, and filter and sort menus with the view on the right. Sorting orders
// the list, so the calendar does without it.
export const ScheduleTools = ({
  canManage,
  counts,
  eventId,
  filter,
  hasGuests,
  onFilterChange,
  onQueryChange,
  onSortChange,
  onViewChange,
  query,
  sort,
  view,
}: {
  canManage: boolean;
  counts: Map<RowFilter, number>;
  eventId: string;
  filter: RowFilter;
  hasGuests: boolean;
  onFilterChange: (filter: RowFilter) => void;
  onQueryChange: (query: string) => void;
  onSortChange: (sort: RowSort | null) => void;
  onViewChange: (view: ScheduleView) => void;
  query: string;
  sort: RowSort | null;
  view: ScheduleView;
}) => (
  <>
    {canManage ? (
      <div>
        <InviteGuestDialog eventId={eventId} />
      </div>
    ) : null}
    {hasGuests ? (
      <div className="flex flex-col gap-2">
        <div className="flex">
          <GuestSearch keepOpen onQueryChange={onQueryChange} query={query} />
        </div>
        <div className="flex items-center gap-2">
          <FilterMenu
            counts={counts}
            filter={filter}
            onFilterChange={onFilterChange}
          />
          {view === ScheduleView.Table ? (
            <SortMenu onSortChange={onSortChange} sort={sort} />
          ) : null}
          <div className="ml-auto">
            <ViewToggle compact onChange={onViewChange} value={view} />
          </div>
        </div>
      </div>
    ) : null}
  </>
);
