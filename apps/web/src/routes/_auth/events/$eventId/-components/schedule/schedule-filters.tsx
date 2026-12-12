import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@bmc/ui/components/input-group";
import {
  NativeSelect,
  NativeSelectOption,
} from "@bmc/ui/components/native-select";
import { SearchIcon } from "lucide-react";
import type { ChangeEvent } from "react";

import { ROW_FILTER_LABELS, RowFilter } from "./schedule-rows";

const isFilter = (value: string): value is RowFilter =>
  Object.values<string>(RowFilter).includes(value);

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
  const handleQuery = (event: ChangeEvent<HTMLInputElement>) => {
    onQueryChange(event.target.value);
  };
  const handleFilter = (event: ChangeEvent<HTMLSelectElement>) => {
    const { value } = event.target;
    onFilterChange(isFilter(value) ? value : RowFilter.All);
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <InputGroup className="sm:flex-1">
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          aria-label="Search guests"
          onChange={handleQuery}
          placeholder="Search by name or email"
          type="search"
          value={query}
        />
      </InputGroup>
      <NativeSelect
        aria-label="Status"
        className="w-full sm:w-56"
        onChange={handleFilter}
        value={filter}
      >
        {ROW_FILTER_LABELS.map(([value, label]) => (
          <NativeSelectOption key={value} value={value}>
            {label} ({counts.get(value) ?? 0})
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
};
