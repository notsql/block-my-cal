import { SelectItem } from "@bmc/ui/components/select";
import { ChevronDownIcon } from "lucide-react";
import type { MouseEvent } from "react";

const SHOW_ALL = "show-all";

// The manual override: choices outside the usual ones stay out of the list until asked
// for. Picking this shows them without choosing anything or closing the list. With nothing
// more to show it is left out.
export const ShowAllItem = ({
  count,
  onShow,
}: {
  count: number;
  onShow: () => void;
}) => {
  const show = (
    event: MouseEvent<HTMLDivElement> & { preventBaseUIHandler: () => void }
  ) => {
    event.preventBaseUIHandler();
    onShow();
  };

  if (count === 0) {
    return null;
  }

  return (
    <SelectItem
      className="text-muted-foreground"
      onClick={show}
      value={SHOW_ALL}
    >
      <ChevronDownIcon aria-hidden="true" />
      Show all ({count} more)
    </SelectItem>
  );
};
