import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import type { ReactNode } from "react";

import { ConnectButton } from "./connect-button";
import type { ConnectStatus } from "./connect-label";

// For a service that needs a choice before its provider opens. The children are the menu's items.
export const ConnectMenu = ({
  broken,
  children,
  kind,
  opening,
}: ConnectStatus & { children: ReactNode }) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      disabled={opening}
      render={<ConnectButton broken={broken} kind={kind} opening={opening} />}
    />
    <DropdownMenuContent align="end" className="min-w-max">
      {children}
    </DropdownMenuContent>
  </DropdownMenu>
);
