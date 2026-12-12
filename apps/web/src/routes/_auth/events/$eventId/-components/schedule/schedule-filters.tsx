import { Button } from "@bmc/ui/components/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@bmc/ui/components/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { SearchIcon } from "lucide-react";
import type { ChangeEvent } from "react";
import { useEffect, useRef, useState } from "react";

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
  const [isSearching, setIsSearching] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // A search in force keeps its box open; an empty one folds back into the button.
  const showSearch = isSearching || query !== "";

  useEffect(() => {
    if (!isSearching) {
      return;
    }

    input.current?.focus();
  }, [isSearching]);

  const handleQuery = (event: ChangeEvent<HTMLInputElement>) => {
    onQueryChange(event.target.value);
  };
  const openSearch = () => {
    setIsSearching(true);
  };
  const closeSearch = () => {
    setIsSearching(false);
  };
  const items = ROW_FILTER_LABELS.map(([value, label]) => ({
    value,
    label: `${label} (${counts.get(value) ?? 0})`,
  }));

  const handleFilter = (value: unknown) => {
    onFilterChange(isFilter(value) ? value : RowFilter.All);
  };

  return (
    <div className="flex flex-1 items-center gap-2">
      {showSearch ? (
        <InputGroup className="flex-1 sm:max-w-sm">
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="Search guests"
            onBlur={closeSearch}
            onChange={handleQuery}
            placeholder="Search by name or email"
            ref={input}
            type="search"
            value={query}
          />
        </InputGroup>
      ) : (
        <Button
          aria-label="Search guests"
          onClick={openSearch}
          size="icon"
          variant="outline"
        >
          <SearchIcon aria-hidden="true" />
        </Button>
      )}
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
