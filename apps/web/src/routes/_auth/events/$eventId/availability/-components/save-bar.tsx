import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import type { ReactNode } from "react";

import { ActionBar } from "@/components/form/action-bar";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";

// The foot of the calendar's panel, with `leading` at the other end from the buttons. On a
// phone it is held at the bottom of the screen instead, reaching into the page's bottom
// padding to end flush. Below md the button labels are short, to leave `leading` room.
export const SaveBar = ({
  hasChanges,
  leading,
  note,
  onDiscard,
  onSave,
  saving,
}: {
  hasChanges: boolean;
  leading: ReactNode;
  // Under `leading`, if there is anything to say.
  note: string | null;
  onDiscard: () => void;
  onSave: () => void;
  saving: boolean;
}) => {
  const wide = useWideTimetable();

  return (
    <ActionBar className="sm:bg-muted/50 -mb-10 py-3 max-sm:gap-1 sm:static sm:mx-0 sm:mt-auto sm:mb-0 sm:px-6 sm:backdrop-blur-none">
      <div className="mr-auto min-w-0 sm:whitespace-nowrap">
        {leading}
        {note === null ? null : (
          <p className="text-muted-foreground text-xs whitespace-normal">
            {note}
          </p>
        )}
      </div>
      {wide && hasChanges ? (
        <p className="text-muted-foreground shrink-0 text-sm">
          Unsaved changes
        </p>
      ) : null}
      <Button
        aria-label="Discard changes"
        disabled={!hasChanges || saving}
        onClick={onDiscard}
        variant="ghost"
      >
        <span>
          Discard<span className="max-md:hidden"> changes</span>
        </span>
      </Button>
      <Button
        aria-label={saving ? undefined : "Save availability"}
        disabled={!hasChanges || saving}
        onClick={onSave}
      >
        {saving ? <Spinner /> : null}
        {saving ? (
          "Saving…"
        ) : (
          <span>
            Save<span className="max-md:hidden"> availability</span>
          </span>
        )}
      </Button>
    </ActionBar>
  );
};
