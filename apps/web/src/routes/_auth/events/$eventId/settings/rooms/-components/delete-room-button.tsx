import { Button } from "@bmc/ui/components/button";
import { Trash2Icon } from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { DeleteRoomDialog } from "./delete-room-dialog";
import type { Room } from "./room-types";

export const DeleteRoomButton = ({
  disabled,
  room,
}: {
  disabled: boolean;
  room: Room;
}) => {
  const [confirming, setConfirming] = useState(false);

  const ask = () => {
    setConfirming(true);
  };

  return (
    <>
      <WithTooltip label={`Delete ${room.name}`}>
        <Button
          aria-label={`Delete ${room.name}`}
          disabled={disabled}
          onClick={ask}
          size="icon"
          variant="ghost"
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      </WithTooltip>
      <DeleteRoomDialog
        onOpenChange={setConfirming}
        open={confirming}
        room={room}
      />
    </>
  );
};
