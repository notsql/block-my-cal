import { Button } from "@bmc/ui/components/button";

import { useFocusOnMount } from "./use-focus-on-mount";

// A setting in short, with the button that opens its view.
export const ShareLine = ({
  action,
  name,
  onOpen,
  takesFocus,
  text,
}: {
  action: string;
  // What the button is called, as its own word says little out of context.
  name: string;
  onOpen: () => void;
  // As its view was the one just left.
  takesFocus: boolean;
  text: string;
}) => {
  const ref = useFocusOnMount<HTMLButtonElement>(takesFocus);

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-muted-foreground min-w-0 text-sm wrap-break-word tabular-nums">
        {text}
      </p>
      <Button
        aria-label={name}
        className="shrink-0"
        onClick={onOpen}
        ref={ref}
        size="sm"
        variant="outline"
      >
        {action}
      </Button>
    </div>
  );
};
