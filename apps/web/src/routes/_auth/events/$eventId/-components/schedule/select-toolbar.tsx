import { Button } from "@bmc/ui/components/button";

// The first row of the phone's bottom bar while guests are being selected. The buttons' own
// padding hangs in the gutter, so the row fits the narrowest phones.
export const SelectToolbar = ({
  count,
  matchingIds,
  onClear,
  onDone,
  onSelectAll,
  selected,
}: {
  count: number;
  // Every guest matching the search and filter, loaded into the list yet or not.
  matchingIds: string[];
  onClear: () => void;
  onDone: () => void;
  onSelectAll: () => void;
  selected: Set<string>;
}) => {
  const hasMatches = matchingIds.length > 0;
  const allSelected = hasMatches && matchingIds.every((id) => selected.has(id));

  return (
    <div
      aria-label="Select guests"
      className="-mx-2.5 flex items-center justify-between gap-1"
      role="toolbar"
    >
      <Button
        disabled={!hasMatches}
        onClick={allSelected ? onClear : onSelectAll}
        variant="ghost"
      >
        {allSelected ? "Clear all" : "Select all"}
      </Button>
      <span className="text-sm whitespace-nowrap tabular-nums" role="status">
        {count === 0 ? "Tap guests to select" : `${count} selected`}
      </span>
      <Button onClick={onDone} variant="ghost">
        Done
      </Button>
    </div>
  );
};
