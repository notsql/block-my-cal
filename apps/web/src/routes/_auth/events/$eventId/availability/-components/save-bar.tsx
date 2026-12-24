import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";

import { ActionBar } from "@/components/form/action-bar";

// Reaches into the page's bottom padding, so it ends flush with the screen.
export const SaveBar = ({
  hasChanges,
  onDiscard,
  onSave,
  saving,
}: {
  hasChanges: boolean;
  onDiscard: () => void;
  onSave: () => void;
  saving: boolean;
}) => (
  <ActionBar className="-mb-10">
    <Button
      disabled={!hasChanges || saving}
      onClick={onDiscard}
      variant="ghost"
    >
      Discard changes
    </Button>
    <Button disabled={!hasChanges || saving} onClick={onSave}>
      {saving ? <Spinner /> : null}
      {saving ? "Saving…" : "Save availability"}
    </Button>
  </ActionBar>
);
