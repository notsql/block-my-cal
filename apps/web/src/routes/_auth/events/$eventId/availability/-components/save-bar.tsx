import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import type { ReactNode } from "react";

import { useWideTimetable } from "@/components/timetable/use-wide-timetable";

import { HoursBar } from "./hours-bar";

// The panel's foot with Discard and Save. Below md the button labels are short, to leave
// `leading` room.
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
    <HoursBar leading={leading} note={note}>
      {wide && hasChanges ? (
        <p className="text-muted-foreground animate-in fade-in-0 shrink-0 text-sm duration-200">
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
    </HoursBar>
  );
};
