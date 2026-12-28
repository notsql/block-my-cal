import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";

import { GuestSearch } from "./guest-search";
import { RowFilterIcon } from "./row-filter-icon";
import { ROW_FILTER_LABELS, RowFilter } from "./schedule-rows";
import type { ScheduleView } from "./schedule-view";
import { ViewToggle } from "./view-toggle";

const isFilter = (value: unknown): value is RowFilter =>
  Object.values<unknown>(RowFilter).includes(value);

// The toolbar's left-hand side: search, the status select and the view. When the row is
// tight, the search box is what gives way.
export const ScheduleFilters = ({
  counts,
  filter,
  onFilterChange,
  onQueryChange,
  onViewChange,
  query,
  view,
}: {
  counts: Map<RowFilter, number>;
  filter: RowFilter;
  onFilterChange: (filter: RowFilter) => void;
  onQueryChange: (query: string) => void;
  onViewChange: (view: ScheduleView) => void;
  query: string;
  view: ScheduleView;
}) => {
  const items = ROW_FILTER_LABELS.map(([value, label]) => ({
    value,
    label: `${label} (${counts.get(value) ?? 0})`,
  }));

  const handleFilter = (value: unknown) => {
    onFilterChange(isFilter(value) ? value : RowFilter.All);
  };

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <GuestSearch onQueryChange={onQueryChange} query={query} />
      <Select items={items} onValueChange={handleFilter} value={filter}>
        <SelectTrigger aria-label="Status" className="bg-card w-44 shrink-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="w-64">
          {items.map(({ label, value }) => (
            <SelectItem key={value} value={value}>
              <span className="flex items-center gap-2">
                <RowFilterIcon filter={value} />
                {label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ViewToggle onChange={onViewChange} value={view} />
    </div>
  );
};
