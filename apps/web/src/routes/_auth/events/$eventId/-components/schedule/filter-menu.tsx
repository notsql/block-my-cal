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

import { WithTooltip } from "@/components/with-tooltip";

import { RowFilterIcon } from "./row-filter-icon";
import { ROW_FILTER_LABELS, RowFilter } from "./schedule-rows";

const isFilter = (value: unknown): value is RowFilter =>
  Object.values<unknown>(RowFilter).includes(value);

// The phone's status filter, with a count for each status. A filter in force shades the
// button and names itself in its tooltip, so the list is never narrowed without saying so.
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

  const label = active === null ? "Filter" : `Filter, ${active}`;

  const handleChange = (value: unknown) => {
    onFilterChange(isFilter(value) ? value : RowFilter.All);
  };

  return (
    <DropdownMenu>
      <WithTooltip label={label}>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={label}
              size="icon"
              variant={active === null ? "outline" : "secondary"}
            />
          }
        >
          <ListFilterIcon aria-hidden="true" />
        </DropdownMenuTrigger>
      </WithTooltip>
      <DropdownMenuContent align="start" className="w-68">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Status</DropdownMenuLabel>
          <DropdownMenuRadioGroup onValueChange={handleChange} value={filter}>
            {ROW_FILTER_LABELS.map(([value, name]) => (
              <DropdownMenuRadioItem closeOnClick key={value} value={value}>
                <RowFilterIcon filter={value} />
                {name}{" "}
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
