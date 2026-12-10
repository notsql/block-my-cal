import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@bmc/ui/components/tooltip";
import type { ReactElement } from "react";

// Icon-only buttons say what they do on hover and focus, not only to screen readers.
export const WithTooltip = ({
  children,
  label,
}: {
  children: ReactElement;
  label: string;
}) => (
  <Tooltip>
    <TooltipTrigger delay={300} render={children} />
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>
);
