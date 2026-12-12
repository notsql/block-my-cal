import { SelectItem } from "@bmc/ui/components/select";
import { ChevronDownIcon } from "lucide-react";
import type { MouseEvent } from "react";

const SHOW_ALL = "show-all";

// The manual override: choices outside the usual ones stay out of the list until asked
// for. Picking this shows them without choosing anything or closing the list. It is always
// there, so an empty override says why instead of vanishing.
export const ShowAllItem = ({
  count,
  none,
  onShow,
}: {
  count: number;
  // Why there is nothing more, e.g. "none busy".
  none: string;
  onShow: () => void;
}) => {
  const show = (
    event: MouseEvent<HTMLDivElement> & { preventBaseUIHandler: () => void }
  ) => {
    event.preventBaseUIHandler();
    onShow();
  };

  return (
    <SelectItem
      className="text-muted-foreground"
      disabled={count === 0}
      onClick={show}
      value={SHOW_ALL}
    >
      <ChevronDownIcon aria-hidden="true" />
      Show all ({count === 0 ? none : `${count} more`})
    </SelectItem>
  );
};
