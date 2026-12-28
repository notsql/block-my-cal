import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";

export const SaveButton = ({
  isSaving,
  label = "Save",
}: {
  isSaving: boolean;
  label?: string;
}) => {
  const text = isSaving ? "Saving…" : label;

  return (
    <Button disabled={isSaving} type="submit">
      {isSaving ? <Spinner /> : null}
      {text}
    </Button>
  );
};
