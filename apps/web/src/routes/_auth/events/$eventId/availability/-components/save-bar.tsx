import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import type { ReactNode } from "react";

import { ActionBar } from "@/components/form/action-bar";

// Reaches into the page's bottom padding, so it ends flush with the screen. A phone shows
// short button labels, which leaves room for `leading` at the other end.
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
}) => (
  <ActionBar className="-mb-10 max-sm:flex-wrap max-sm:gap-y-2 max-sm:py-3">
    {note ? (
      <p className="text-muted-foreground w-full text-xs">{note}</p>
    ) : null}
    <div className="flex w-full items-center justify-end gap-3 max-sm:gap-1">
      {leading ? <div className="mr-auto">{leading}</div> : null}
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
