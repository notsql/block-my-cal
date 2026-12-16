import { Button } from "@bmc/ui/components/button";
import type { ReactNode } from "react";

// A step's way out: back on the left when there is somewhere to go back to, on the right.
export const StepActions = ({
  children,
  onBack,
}: {
  children: ReactNode;
  onBack?: () => void;
}) => (
  <div className="flex items-center justify-between gap-3 border-t pt-6">
    {onBack === undefined ? (
      <span />
    ) : (
      <Button onClick={onBack} type="button" variant="outline">
        Back
      </Button>
    )}
    {children}
  </div>
);
