import { Button } from "@bmc/ui/components/button";
import { Trash2Icon } from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import type { Team } from "../../../-components/people-types";
import { DeleteTeamDialog } from "./delete-team-dialog";

export const DeleteTeamButton = ({ team }: { team: Team }) => {
  const [confirming, setConfirming] = useState(false);

  const ask = () => {
    setConfirming(true);
  };

  return (
    <>
      <WithTooltip label={`Delete ${team.name}`}>
        <Button
          aria-label={`Delete ${team.name}`}
          onClick={ask}
          size="icon"
          variant="ghost"
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      </WithTooltip>
      <DeleteTeamDialog
        onOpenChange={setConfirming}
        open={confirming}
        team={team}
      />
    </>
  );
};
