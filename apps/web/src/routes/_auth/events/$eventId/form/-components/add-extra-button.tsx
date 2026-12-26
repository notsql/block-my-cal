import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";

export const AddExtraButton = ({
  label,
  name,
  onAdd,
}: {
  label: string;
  // What it does, in full, for screen readers.
  name: string;
  onAdd: () => void;
}) => (
  <Button
    aria-label={name}
    className="text-muted-foreground"
    onClick={onAdd}
    type="button"
    variant="ghost"
  >
    <PlusIcon aria-hidden="true" />
    {label}
  </Button>
);
