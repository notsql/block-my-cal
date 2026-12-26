import { Button } from "@bmc/ui/components/button";
import { Input } from "@bmc/ui/components/input";
import { XIcon } from "lucide-react";
import type { ChangeEvent, KeyboardEvent } from "react";

export const OptionInput = ({
  describedBy,
  id,
  invalid,
  number,
  onAddBelow,
  onChange,
  onRemove,
  value,
}: {
  describedBy: string | undefined;
  id: string;
  invalid: boolean;
  // Counts from 1.
  number: number;
  onAddBelow: () => void;
  onChange: (value: string) => void;
  // Left out for the only option.
  onRemove: (() => void) | undefined;
  value: string;
}) => {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter also picks a word in Chinese or Japanese typing, which adds nothing.
    if (event.key !== "Enter" || event.nativeEvent.isComposing) {
      return;
    }

    event.preventDefault();
    onAddBelow();
  };

  return (
    <div className="flex gap-1">
      <Input
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-label={`Option ${number}`}
        id={id}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        type="text"
        value={value}
      />
      {onRemove === undefined ? null : (
        <Button
          aria-label={`Remove option ${number}`}
          onClick={onRemove}
          size="icon"
          type="button"
          variant="ghost"
        >
          <XIcon aria-hidden="true" />
        </Button>
      )}
    </div>
  );
};
