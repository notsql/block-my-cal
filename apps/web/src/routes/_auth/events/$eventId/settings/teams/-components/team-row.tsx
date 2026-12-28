import { Button } from "@bmc/ui/components/button";
import { PencilIcon } from "lucide-react";
import { useState } from "react";
import { TeamSwatch } from "@/components/event/team-swatch";
import { WithTooltip } from "@/components/with-tooltip";
import type { Team } from "../../../-components/people-types";

import { useWideSettings } from "../../-components/use-wide-settings";
import { DeleteTeamButton } from "./delete-team-button";
import { RenameTeamForm } from "./rename-team-form";
import { TeamActionsMenu } from "./team-actions-menu";

export const TeamRow = ({ index, team }: { index: number; team: Team }) => {
  const [renaming, setRenaming] = useState(false);
  const wide = useWideSettings();
  const startRenaming = () => {
    setRenaming(true);
  };
  const stopRenaming = () => {
    setRenaming(false);
  };

  if (renaming) {
    return (
      <li className="px-5 py-3 sm:px-8">
        <RenameTeamForm onDone={stopRenaming} team={team} />
      </li>
    );
  }

  if (!wide) {
    return (
      <li className="flex items-center justify-between gap-3 py-2 pr-3 pl-5 sm:pr-6 sm:pl-8">
        <span className="flex min-w-0 items-center gap-3">
          <TeamSwatch index={index} />
          <span className="truncate text-sm font-medium">{team.name}</span>
        </span>
        <TeamActionsMenu onRename={startRenaming} team={team} />
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-3 py-3 pr-6 pl-8">
      <span className="flex min-w-0 items-center gap-3">
        <TeamSwatch index={index} />
        <span className="truncate text-sm font-medium">{team.name}</span>
      </span>
      <div className="flex gap-1">
        <WithTooltip label={`Rename ${team.name}`}>
          <Button
            aria-label={`Rename ${team.name}`}
            onClick={startRenaming}
            size="icon"
            variant="ghost"
          >
            <PencilIcon aria-hidden="true" />
          </Button>
        </WithTooltip>
        <DeleteTeamButton team={team} />
      </div>
    </li>
  );
};
