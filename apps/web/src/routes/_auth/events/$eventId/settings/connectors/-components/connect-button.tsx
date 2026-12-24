import { Button } from "@bmc/ui/components/button";
import type { ComponentProps } from "react";

import type { ConnectStatus } from "./connect-label";
import { connectLabel } from "./connect-label";

// The one button every service connects with, so that all rows look the same.
export const ConnectButton = ({
  broken,
  disabled = false,
  kind,
  opening,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "size" | "variant"> &
  ConnectStatus) => {
  const { name, text } = connectLabel({ broken, kind, opening });

  return (
    <Button
      {...props}
      aria-label={name}
      disabled={disabled || opening}
      type="button"
      variant="outline"
    >
      {text}
    </Button>
  );
};
