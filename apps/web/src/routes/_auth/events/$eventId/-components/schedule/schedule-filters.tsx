import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";

import { GuestSearch } from "./guest-search";
import { ROW_FILTER_LABELS, RowFilter } from "./schedule-rows";

const isFilter = (value: unknown): value is RowFilter =>
  Object.values<unknown>(RowFilter).includes(value);

export const ScheduleFilters = ({
  counts,
  filter,
  onFilterChange,
  onQueryChange,
  query,
}: {
  counts: Map<RowFilter, number>;
  filter: RowFilter;
  onFilterChange: (filter: RowFilter) => void;
  onQueryChange: (query: string) => void;
  query: string;
}) => {
  const items = ROW_FILTER_LABELS.map(([value, label]) => ({
    value,
    label: `${label} (${counts.get(value) ?? 0})`,
  }));

  const handleFilter = (value: unknown) => {
    onFilterChange(isFilter(value) ? value : RowFilter.All);
  };

  return (
    <div className="flex flex-1 items-center gap-2">
      <GuestSearch onQueryChange={onQueryChange} query={query} />
      <Select items={items} onValueChange={handleFilter} value={filter}>
        <SelectTrigger aria-label="Status" className="w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map(({ label, value }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
