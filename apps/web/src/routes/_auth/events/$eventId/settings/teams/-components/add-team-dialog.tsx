import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useRef, useState } from "react";

import { NewTeamDialog } from "./new-team-dialog";

// Holds the dialog that adds a team, around a page that puts its button where it likes. The
// button moves once there is a first team, listed before it is saved, so the dialog must not
// move with it. Asked for as a row, the button closes a phone's list instead of heading it.
export const AddTeamDialog = ({
  asRow = false,
  children,
  eventId,
}: {
  asRow?: boolean;
  children: (addButton: ReactNode) => ReactNode;
  eventId: string;
}) => {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const show = () => {
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
  };

  return (
    <>
      {children(
        <Button
          className={
            asRow ? "h-12 w-full justify-start rounded-none px-5 sm:px-8" : ""
          }
          onClick={show}
          ref={buttonRef}
          variant={asRow ? "ghost" : "default"}
        >
          <PlusIcon aria-hidden="true" />
          Add team
        </Button>
      )}
      <NewTeamDialog
        eventId={eventId}
        finalFocus={buttonRef}
        onAdded={close}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
};
