import { cn } from "@bmc/ui/lib/utils";

import { teamHueClass } from "./team-hue";

export const TeamSwatch = ({ index }: { index: number }) => (
  <span
    aria-hidden="true"
    className={cn("size-2.5 shrink-0 rounded-full", teamHueClass(index))}
  />
);
