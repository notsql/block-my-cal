import { FilterMenu } from "./filter-menu";
import { GuestSearch } from "./guest-search";
import { ScheduleFilters } from "./schedule-filters";
import type { RowFilter, RowSort } from "./schedule-rows";
import { ScheduleView } from "./schedule-view";
import { SortMenu } from "./sort-menu";
import { ViewToggle } from "./view-toggle";

// The toolbar while no guest is ticked. From lg up: search, the status select and the
// view. On a phone: search across the top, then filter and sort menus with the view on
// the right. Sorting orders the list, so the calendar does without it.
export const ScheduleTools = ({
  counts,
  filter,
  onFilterChange,
  onQueryChange,
  onSortChange,
  onViewChange,
  query,
  sort,
  view,
  wide,
}: {
  counts: Map<RowFilter, number>;
  filter: RowFilter;
  onFilterChange: (filter: RowFilter) => void;
  onQueryChange: (query: string) => void;
  onSortChange: (sort: RowSort | null) => void;
  onViewChange: (view: ScheduleView) => void;
  query: string;
  sort: RowSort | null;
  view: ScheduleView;
  wide: boolean;
}) => {
  if (wide) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <ScheduleFilters
          counts={counts}
          filter={filter}
          onFilterChange={onFilterChange}
          onQueryChange={onQueryChange}
          query={query}
        />
        <ViewToggle onChange={onViewChange} value={view} />
      </div>
    );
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
          <ViewToggle compact onChange={onViewChange} value={view} />
        </div>
      </div>
    </div>
  );
};
