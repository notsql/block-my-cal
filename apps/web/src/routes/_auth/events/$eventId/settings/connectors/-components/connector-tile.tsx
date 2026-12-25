import { ItemMedia } from "@bmc/ui/components/item";
import type { ReactNode } from "react";

// The small white square that holds a service's logo or an icon.
export const ConnectorTile = ({ children }: { children: ReactNode }) => (
  <ItemMedia className="size-9 rounded-md border bg-white">
    {children}
  </ItemMedia>
);
