import {
  Collapsible,
  CollapsibleContent,
} from "@bmc/ui/components/collapsible";
import type { ReactNode } from "react";
import { useLayoutEffect, useRef } from "react";

// One step of picking a time. As one folds away the other opens in its place; the one
// folding away is out of reach at once, and gone when it has closed.
export const WhenStep = ({
  children,
  focusOn,
  open,
  takesFocus,
}: {
  children: ReactNode;
  // What to focus as the step opens: the first of these selectors that finds something.
  focusOn: string[];
  open: boolean;
  takesFocus: boolean;
}) => {
  const ref = useRef<HTMLDivElement>(null);

  // Before paint, as the browser drops focus from the step that is folding away.
  useLayoutEffect(() => {
    if (!(open && takesFocus)) {
      return;
    }

    const target = focusOn
      .map((selector) => ref.current?.querySelector<HTMLElement>(selector))
      .find((found) => found instanceof HTMLElement);

    // The step is still folded, so scrolling to the target would shift what is inside it.
    target?.focus({ preventScroll: true });
  }, [focusOn, open, takesFocus]);

  return (
    <Collapsible open={open}>
      <CollapsibleContent
        className="group/step data-open:animate-collapsible-down data-closed:animate-collapsible-up data-closed:fill-mode-forwards overflow-hidden"
        inert={!open}
        ref={ref}
      >
        <div className="transition-opacity duration-200 ease-out group-data-closed/step:opacity-0 group-data-starting-style/step:opacity-0">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};
