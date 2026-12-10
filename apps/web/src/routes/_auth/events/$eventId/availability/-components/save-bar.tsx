import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";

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
  <div className="bg-background/95 sticky bottom-0 -mx-5 flex items-center justify-end gap-3 border-t px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8">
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
  </div>
);
