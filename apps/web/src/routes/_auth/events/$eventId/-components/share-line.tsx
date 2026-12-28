import { Button } from "@bmc/ui/components/button";

import { useFocusOnMount } from "./use-focus-on-mount";

// A setting and what it is now, with the button that opens its view.
export const ShareLine = ({
  action,
  label,
  name,
  onOpen,
  takesFocus,
  text,
}: {
  action: string;
  label: string;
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
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-muted-foreground text-sm wrap-break-word tabular-nums">
          {text}
        </p>
      </div>
      <Button
        aria-label={name}
        className="shrink-0"
        onClick={onOpen}
        ref={ref}
        variant="outline"
      >
        {action}
      </Button>
    </div>
  );
};
