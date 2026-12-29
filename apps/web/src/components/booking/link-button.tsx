import { Button } from "@bmc/ui/components/button";

// A quiet action within a line of text, underlined as links in text are.
export const LinkButton = ({
  accessibleName,
  disabled,
  label,
  onClick,
}: {
  // Says more than the label does, for a label only clear from what is around it.
  accessibleName?: string;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) => (
  <Button
    aria-label={accessibleName}
    className="text-foreground h-auto rounded-sm border-0 p-0 font-normal underline hover:decoration-2"
    disabled={disabled}
    onClick={onClick}
    type="button"
    variant="link"
  >
    {label}
  </Button>
);
