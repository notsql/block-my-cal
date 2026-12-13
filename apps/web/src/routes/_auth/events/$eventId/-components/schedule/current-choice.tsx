import { XIcon } from "lucide-react";
import type { ReactNode } from "react";

// Classes for the item of the value already chosen: under the pointer its tick (the item's
// last child) gives way to the × that CurrentChoice draws in the same spot. Hover, not
// highlight: the list opens with this item highlighted, which would show the × at once.
export const CURRENT_ITEM = "group/choice hover:*:not-first:last:invisible";

// The value already chosen, at the top of its list: pressing it clears it, so a × takes the
// tick's place while the item is hovered.
export const CurrentChoice = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <span className="absolute top-1/2 right-2 flex size-4 -translate-y-1/2 items-center justify-center opacity-0 group-hover/choice:opacity-100">
      <XIcon aria-hidden="true" className="size-3.5" />
    </span>
  </>
);
