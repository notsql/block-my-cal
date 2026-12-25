import { cn } from "@bmc/ui/lib/utils";

import { FilterMenu } from "./filter-menu";
import { GuestSearch } from "./guest-search";
import type { RowFilter, RowSort } from "./schedule-rows";
import { ScheduleView } from "./schedule-view";
import { SortMenu } from "./sort-menu";
import type { useGuestSelection } from "./use-guest-selection";
import { ViewToggle } from "./view-toggle";

// Under the event bar, which is taller below md, where its tabs have a row of their own. The
// padding is taken back by the margins, so the row sits where it did before it stuck.
const STUCK_ROW =
  "bg-background sticky top-23.25 z-25 -mx-5 -mt-4 -mb-2 px-5 py-2 sm:-mx-8 sm:px-8 md:top-14.25";

// The narrow schedule's controls, once there are guests: search across the width, then
// filter and sort menus with the view on the right. Sorting orders the list, so the calendar
// does without it, and leaving the list ends any selecting. While selecting, the second row
// counts the selected guests and stays in sight. The rows are the section's own children, so
// that it can stick for the whole list.
export const ScheduleTools = ({
  counts,
  filter,
  hasGuests,
  onFilterChange,
  onQueryChange,
  onSortChange,
  onViewChange,
  query,
  selectedCount,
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
  selectedCount: number;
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
    <>
      <div className="flex">
        <GuestSearch keepOpen onQueryChange={onQueryChange} query={query} />
      </div>
      <div
        className={cn(
          "flex items-center gap-2",
          selection.selecting ? STUCK_ROW : "-mt-2"
        )}
      >
        <FilterMenu
          counts={counts}
          filter={filter}
          onFilterChange={onFilterChange}
        />
        {view === ScheduleView.Table ? (
          <SortMenu onSortChange={onSortChange} sort={sort} />
        ) : null}
        {selection.selecting ? (
          <span
            className="text-sm font-medium whitespace-nowrap tabular-nums"
            role="status"
          >
            {selectedCount} selected
          </span>
        ) : null}
        <div className="ml-auto">
          <ViewToggle compact onChange={changeView} value={view} />
        </div>
      </div>
    </>
  );
};
