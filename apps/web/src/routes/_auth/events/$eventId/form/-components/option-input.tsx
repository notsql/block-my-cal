import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@bmc/ui/components/input-group";
import type { LucideIcon } from "lucide-react";
import { XIcon } from "lucide-react";
import type { ChangeEvent, KeyboardEvent } from "react";

import { isComposing } from "./is-composing";

export const OptionInput = ({
  describedBy,
  id,
  invalid,
  marker: Marker,
  number,
  onAddBelow,
  onChange,
  onRemove,
  value,
}: {
  describedBy: string | undefined;
  id: string;
  invalid: boolean;
  // The shape guests tick.
  marker: LucideIcon;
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
    if (event.key !== "Enter" || isComposing(event)) {
      return;
    }

    event.preventDefault();
    onAddBelow();
  };

  return (
    // Drawn like the option guests pick.
    <InputGroup className="bg-card hover:not-focus-within:bg-muted h-11 transition duration-200">
      <InputGroupAddon className="pr-1.5 pl-3">
        <Marker aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-label={`Option ${number}`}
        className="font-medium"
        id={id}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={`Option ${number}`}
        type="text"
        value={value}
      />
      {onRemove === undefined ? null : (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label={`Remove option ${number}`}
            onClick={onRemove}
            size="icon-sm"
          >
            <XIcon aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
};
