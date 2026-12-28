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
  CircleDotIcon,
  ClockIcon,
  ListIcon,
  UserRoundIcon,
} from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";

import type { RowSort } from "./schedule-rows";
import { SortColumn, SortDirection } from "./schedule-rows";

// The default order (meetings by time, then guests still waiting) is no sort at all.
const DEFAULT = "default";

const FIELDS: [SortColumn, string, LucideIcon][] = [
  [SortColumn.Guest, "Guest", UserRoundIcon],
  [SortColumn.When, "When", ClockIcon],
  [SortColumn.Status, "Status", CircleDotIcon],
];

const isColumn = (value: unknown): value is SortColumn =>
  Object.values<unknown>(SortColumn).includes(value);

const isDirection = (value: unknown): value is SortDirection =>
  Object.values<unknown>(SortDirection).includes(value);

// Orders the guests by a field, either way round; the order only applies once a field is
// picked.
export const SortMenu = ({
  onSortChange,
  sort,
}: {
  onSortChange: (sort: RowSort | null) => void;
  sort: RowSort | null;
}) => {
  const handleField = (value: unknown) => {
    if (!isColumn(value)) {
      onSortChange(null);
      return;
    }

    onSortChange({
      column: value,
      direction: sort?.direction ?? SortDirection.Ascending,
    });
  };
  const handleDirection = (value: unknown) => {
    if (sort === null || !isDirection(value)) {
      return;
    }

    onSortChange({ column: sort.column, direction: value });
  };

  return (
    <DropdownMenu>
      <WithTooltip label="Sort">
        <DropdownMenuTrigger
          render={
            <Button
              aria-label="Sort"
              size="icon"
              variant={sort === null ? "outline" : "secondary"}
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
            value={sort?.column ?? DEFAULT}
          >
            <DropdownMenuRadioItem value={DEFAULT}>
              <ListIcon aria-hidden="true" />
              Default
            </DropdownMenuRadioItem>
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
            value={sort?.direction ?? null}
          >
            <DropdownMenuRadioItem
              disabled={sort === null}
              value={SortDirection.Ascending}
            >
              <ArrowUpIcon aria-hidden="true" />
              Ascending
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem
              disabled={sort === null}
              value={SortDirection.Descending}
            >
              <ArrowDownIcon aria-hidden="true" />
              Descending
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
