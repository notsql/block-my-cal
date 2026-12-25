import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { EllipsisIcon } from "lucide-react";
import type { ReactNode } from "react";

// Where a linked service's rarer and destructive actions wait. The children are its items.
export const ConnectorMenu = ({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button aria-label={`${title} options`} size="icon" variant="ghost" />
      }
    >
      <EllipsisIcon aria-hidden="true" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-44">
      {children}
    </DropdownMenuContent>
  </DropdownMenu>
);
