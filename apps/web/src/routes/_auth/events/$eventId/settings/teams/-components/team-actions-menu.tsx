import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import type { Team } from "../../../-components/people-types";
import { DeleteTeamDialog } from "./delete-team-dialog";

// The phone's actions for a team, folded into one menu so the name keeps the row.
export const TeamActionsMenu = ({
  onRename,
  team,
}: {
  onRename: () => void;
  team: Team;
}) => {
  const [confirming, setConfirming] = useState(false);

  const ask = () => {
    setConfirming(true);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`Team actions, ${team.name}`}
              size="icon"
              variant="ghost"
            />
          }
        >
          <EllipsisVerticalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-36">
          <DropdownMenuItem onClick={onRename}>
            <PencilIcon aria-hidden="true" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem onClick={ask} variant="destructive">
            <Trash2Icon aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteTeamDialog
        onOpenChange={setConfirming}
        open={confirming}
        team={team}
      />
    </>
  );
};
