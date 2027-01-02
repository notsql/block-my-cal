import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CalendarPlusIcon,
  CircleDotIcon,
  ClockIcon,
  UserRoundIcon,
} from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";

import type { RowSort } from "./schedule-rows";
import {
  DEFAULT_SORT,
  firstDirection,
  SortColumn,
  SortDirection,
} from "./schedule-rows";

const FIELDS: [SortColumn, string, LucideIcon][] = [
  [SortColumn.Created, "Created", CalendarPlusIcon],
  [SortColumn.Guest, "Guest", UserRoundIcon],
  [SortColumn.When, "When", ClockIcon],
  [SortColumn.Status, "Status", CircleDotIcon],
];

const isColumn = (value: unknown): value is SortColumn =>
  Object.values<unknown>(SortColumn).includes(value);

const isDirection = (value: unknown): value is SortDirection =>
  Object.values<unknown>(SortDirection).includes(value);

// Going to or from Created starts the new field its own way round; the others keep the order.
const nextDirection = (sort: RowSort, column: SortColumn): SortDirection => {
  if (column === SortColumn.Created || sort.column === SortColumn.Created) {
    return firstDirection(column);
  }

  return sort.direction;
};

// Orders the guests by a field, either way round.
export const SortMenu = ({
  onSortChange,
  sort,
}: {
  onSortChange: (sort: RowSort) => void;
  sort: RowSort;
}) => {
  const handleField = (value: unknown) => {
    if (!isColumn(value) || value === sort.column) {
      return;
    }

    onSortChange({ column: value, direction: nextDirection(sort, value) });
  };
  const handleDirection = (value: unknown) => {
    if (!isDirection(value)) {
      return;
    }

    onSortChange({ column: sort.column, direction: value });
  };

  const isDefault =
    sort.column === DEFAULT_SORT.column &&
    sort.direction === DEFAULT_SORT.direction;

  return (
    <DropdownMenu>
      <WithTooltip label="Sort">
        <DropdownMenuTrigger
          render={
            <Button
              aria-label="Sort"
              size="icon"
              variant={isDefault ? "outline" : "secondary"}
            />
          }
        >
          <ArrowUpDownIcon aria-hidden="true" />
        </DropdownMenuTrigger>
      </WithTooltip>
      <DropdownMenuContent align="start" className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Sort by</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={handleField}
            value={sort.column}
          >
            {FIELDS.map(([value, label, Icon]) => (
              <DropdownMenuRadioItem key={value} value={value}>
                <Icon aria-hidden="true" />
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Order</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={handleDirection}
            value={sort.direction}
          >
            <DropdownMenuRadioItem value={SortDirection.Ascending}>
              <ArrowUpIcon aria-hidden="true" />
              Ascending
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value={SortDirection.Descending}>
              <ArrowDownIcon aria-hidden="true" />
              Descending
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
