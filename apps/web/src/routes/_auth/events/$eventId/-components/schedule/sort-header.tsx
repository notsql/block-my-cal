import { Button } from "@bmc/ui/components/button";
import { TableHead } from "@bmc/ui/components/table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";

import type { RowSort, SortColumn } from "./schedule-rows";
import { SortDirection } from "./schedule-rows";

const ICON = {
  [SortDirection.Ascending]: ArrowUpIcon,
  [SortDirection.Descending]: ArrowDownIcon,
};

// A column heading that sorts by its column, then reverses on the next click.
export const SortHeader = ({
  column,
  label,
  onSort,
  sort,
}: {
  column: SortColumn;
  label: string;
  onSort: (column: SortColumn) => void;
  sort: RowSort | null;
}) => {
  const direction = sort?.column === column ? sort.direction : null;
  const Icon = direction === null ? ArrowUpDownIcon : ICON[direction];

  const handleClick = () => {
    onSort(column);
  };

  return (
    <TableHead aria-sort={direction ?? "none"}>
      <Button
        className="hover:bg-background -ml-2.5 font-medium"
        onClick={handleClick}
        size="sm"
        variant="ghost"
      >
        {label}
        <Icon
          aria-hidden="true"
          className={direction === null ? "text-muted-foreground" : undefined}
        />
      </Button>
    </TableHead>
  );
};
