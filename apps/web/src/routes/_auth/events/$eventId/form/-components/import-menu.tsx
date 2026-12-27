import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { Link } from "@tanstack/react-router";
import { ImportIcon } from "lucide-react";

// Where questions can be imported from.
export const ImportMenu = ({ eventId }: { eventId: string }) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          className="h-12 w-full rounded-xl"
          type="button"
          variant="outline"
        />
      }
    >
      <ImportIcon aria-hidden="true" />
      Import questions
    </DropdownMenuTrigger>
    <DropdownMenuContent>
      <DropdownMenuItem
        render={<Link params={{ eventId }} to="/events/$eventId/form/import" />}
      >
        Google Forms
      </DropdownMenuItem>
      <DropdownMenuItem
        render={
          <Link
            params={{ eventId }}
            to="/events/$eventId/form/import/microsoft"
          />
        }
      >
        Microsoft Forms
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);
