import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { NewTeamDialog } from "./new-team-dialog";

export const AddTeamDialog = ({ eventId }: { eventId: string }) => {
  const [open, setOpen] = useState(false);

  const show = () => {
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
  };

  return (
    <>
      <Button onClick={show}>
        <PlusIcon aria-hidden="true" />
        Add team
      </Button>
      <NewTeamDialog
        eventId={eventId}
        onAdded={close}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
};
