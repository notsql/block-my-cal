import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import type { ReactNode } from "react";

import { ActionBar } from "@/components/form/action-bar";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";

// The foot of the calendar's panel, with `leading` at the other end from the buttons. On a
// phone it is held at the bottom of the screen instead, reaching into the page's bottom
// padding to end flush, and shows short button labels to leave `leading` room.
export const SaveBar = ({
  hasChanges,
  leading,
  note,
  onDiscard,
  onSave,
  saving,
}: {
  hasChanges: boolean;
  leading?: ReactNode;
  // A line of its own above the buttons.
  note?: string;
  onDiscard: () => void;
  onSave: () => void;
  saving: boolean;
}) => {
  const wide = useWideTimetable();

  return (
    <ActionBar className="sm:bg-muted/50 max-sm:-mb-10 max-sm:flex-wrap max-sm:gap-y-2 max-sm:py-3 sm:static sm:mx-0 sm:mt-auto sm:px-6 sm:py-3 sm:backdrop-blur-none">
      {note ? (
        <p className="text-muted-foreground w-full text-xs">{note}</p>
      ) : null}
      <div className="flex w-full items-center justify-end gap-3 max-sm:gap-1">
        {leading ? <div className="mr-auto">{leading}</div> : null}
        {wide && hasChanges ? (
          <p className="text-muted-foreground text-sm">Unsaved changes</p>
        ) : null}
        <Button
          aria-label="Discard changes"
          disabled={!hasChanges || saving}
          onClick={onDiscard}
          variant="ghost"
        >
          <span>
            Discard<span className="max-sm:hidden"> changes</span>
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
              Save<span className="max-sm:hidden"> availability</span>
            </span>
          )}
        </Button>
      </div>
    </ActionBar>
  );
};
