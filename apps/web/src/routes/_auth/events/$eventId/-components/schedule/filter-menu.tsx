import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { ListFilterIcon } from "lucide-react";

import { ROW_FILTER_LABELS, RowFilter } from "./schedule-rows";

const isFilter = (value: unknown): value is RowFilter =>
  Object.values<unknown>(RowFilter).includes(value);

// The phone's status filter, with a count for each status. A filter in force shades the
// button and names itself in its label, so the list is never narrowed without saying so.
export const FilterMenu = ({
  counts,
  filter,
  onFilterChange,
}: {
  counts: Map<RowFilter, number>;
  filter: RowFilter;
  onFilterChange: (filter: RowFilter) => void;
}) => {
  const active =
    filter === RowFilter.All
      ? null
      : (ROW_FILTER_LABELS.find(([value]) => value === filter)?.[1] ?? null);

  const handleChange = (value: unknown) => {
    onFilterChange(isFilter(value) ? value : RowFilter.All);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={active === null ? "Filter" : `Filter, ${active}`}
            variant={active === null ? "outline" : "secondary"}
          />
        }
      >
        <ListFilterIcon aria-hidden="true" />
        {active ?? "Filter"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Status</DropdownMenuLabel>
          <DropdownMenuRadioGroup onValueChange={handleChange} value={filter}>
            {ROW_FILTER_LABELS.map(([value, label]) => (
              <DropdownMenuRadioItem closeOnClick key={value} value={value}>
                {label}{" "}
                <span className="text-muted-foreground tabular-nums">
                  ({counts.get(value) ?? 0})
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
