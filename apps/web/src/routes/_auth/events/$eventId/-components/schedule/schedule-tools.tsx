import { FilterMenu } from "./filter-menu";
import { GuestSearch } from "./guest-search";
import type { RowFilter, RowSort } from "./schedule-rows";
import { ScheduleView } from "./schedule-view";
import { SortMenu } from "./sort-menu";
import type { useGuestSelection } from "./use-guest-selection";
import { ViewToggle } from "./view-toggle";

// The narrow schedule's controls, once there are guests: search across the width, then
// filter and sort menus with the view on the right. Sorting orders the list, so the calendar
// does without it, and leaving the list ends any selecting.
export const ScheduleTools = ({
  counts,
  filter,
  hasGuests,
  onFilterChange,
  onQueryChange,
  onSortChange,
  onViewChange,
  query,
  selection,
  sort,
  view,
}: {
  counts: Map<RowFilter, number>;
  filter: RowFilter;
  hasGuests: boolean;
  onFilterChange: (filter: RowFilter) => void;
  onQueryChange: (query: string) => void;
  onSortChange: (sort: RowSort | null) => void;
  onViewChange: (view: ScheduleView) => void;
  query: string;
  selection: ReturnType<typeof useGuestSelection>;
  sort: RowSort | null;
  view: ScheduleView;
}) => {
  const changeView = (next: ScheduleView) => {
    if (selection.selecting && next !== ScheduleView.Table) {
      selection.end();
    }

    onViewChange(next);
  };

  if (!hasGuests) {
    return null;
  }

  return (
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
          <ViewToggle compact onChange={changeView} value={view} />
        </div>
      </div>
    </div>
  );
};
