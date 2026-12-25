import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@bmc/ui/components/input-group";
import type { ChangeEvent, KeyboardEvent } from "react";
import { useState } from "react";

import { LONGEST_SLOT, SLOT_STEP, toSlotMinutes } from "./slot-minutes";

// Shows what is typed until the person leaves the box or presses Enter, then the length in
// use. That length follows every number typed, so saving never waits for the box.
export const SlotMinutesInput = ({
  minutes,
  onBlur,
  onChange,
}: {
  minutes: number;
  onBlur: () => void;
  onChange: (minutes: number) => void;
}) => {
  const [typed, setTyped] = useState<string | null>(null);
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    const next = toSlotMinutes(value);

    setTyped(value);

    if (next !== null) {
      onChange(next);
    }
  };
  const handleBlur = () => {
    setTyped(null);
    onBlur();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      setTyped(null);
    }
  };

  return (
    <InputGroup className="w-32">
      <InputGroupInput
        aria-label="Minutes per interview"
        className="tabular-nums"
        inputMode="numeric"
        max={LONGEST_SLOT}
        min={SLOT_STEP}
        onBlur={handleBlur}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        step={SLOT_STEP}
        type="number"
        value={typed ?? String(minutes)}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>min</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
};
