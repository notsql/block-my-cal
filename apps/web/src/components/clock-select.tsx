import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@bmc/ui/components/combobox";
import type { ComponentProps } from "react";
import { useState } from "react";

import {
  isNumberLabel,
  matchesClock,
  namedClock,
  namedFirst,
} from "@/lib/clock-search";

import type { ClockOptionsProps } from "./clock-option";
import { NONE_PICKED, pickedName } from "./clock-option";

type InputValueChange = NonNullable<
  ComponentProps<typeof Combobox>["onInputValueChange"]
>;
type InputKeyDown = NonNullable<
  ComponentProps<typeof ComboboxInput>["onKeyDown"]
>;

// The hours or minutes as a field to type in or pick from. Text that names no option goes
// back to the last choice.
export const ClockSelect = ({
  disabled = false,
  emptyText = "No match.",
  format,
  label,
  onChange,
  options,
  picked = NONE_PICKED,
  placeholder,
  value,
}: ClockOptionsProps & {
  disabled?: boolean;
  emptyText?: string;
  placeholder?: string;
}) => {
  const [open, setOpen] = useState(false);
  // Null at rest, when the field shows the chosen option.
  const [typed, setTyped] = useState<string | null>(null);

  const labelOf = (option: number | null): string =>
    option === null ? "" : format(option);
  const digitsOnly = options.every((option) => isNumberLabel(format(option)));

  const choose = (next: number | null) => {
    // Clearing the text reports no value, but never clears the choice.
    if (next === null) {
      return;
    }

    setTyped(null);

    if (next !== value) {
      onChange(next);
    }
  };
  const changeText: InputValueChange = (next, { reason }) => {
    if (reason === "input-change") {
      setTyped(next);
    }
  };
  const leave = () => {
    if (typed === null) {
      return;
    }

    setTyped(null);
    choose(namedClock(options, typed, format));
  };
  const selectText = (input: HTMLInputElement) => {
    if (typed === null) {
      input.select();
    }
  };
  const handleKeyDown: InputKeyDown = (event) => {
    if (event.key === "Escape") {
      setTyped(null);

      // With the list closed, Escape is for the popover or dialog around the field.
      if (!open) {
        event.preventBaseUIHandler();
      }
    }

    // Text still being typed must not send the form with the choice it hides.
    if (event.key === "Enter" && typed !== null) {
      event.preventDefault();
      setTyped(null);
    }
  };

  return (
    <Combobox
      autoHighlight
      disabled={disabled}
      filter={(option: number, query) => matchesClock(option, query, format)}
      inputValue={typed ?? labelOf(value)}
      items={namedFirst(options, typed ?? "", format)}
      itemToStringLabel={labelOf}
      onInputValueChange={changeText}
      onOpenChange={setOpen}
      onValueChange={choose}
      open={open}
      value={value}
    >
      <ComboboxInput
        aria-label={label}
        className="min-w-0 flex-1 tabular-nums"
        disabled={disabled}
        inputMode={digitsOnly ? "numeric" : undefined}
        onBlur={leave}
        onClick={(event) => {
          selectText(event.currentTarget);
        }}
        onFocus={(event) => {
          selectText(event.currentTarget);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        showTrigger={false}
      >
        {/* Only for the mouse, so Tab goes from the hour straight to the minute. */}
        <ComboboxTrigger aria-hidden="true" disabled={disabled} tabIndex={-1} />
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>{emptyText}</ComboboxEmpty>
        <ComboboxList>
          {(option: number) => (
            <ComboboxItem
              aria-label={pickedName(format(option), picked.has(option))}
              className="tabular-nums"
              key={option}
              value={option}
            >
              {format(option)}
              {picked.has(option) ? (
                <span
                  aria-hidden="true"
                  className="bg-primary size-1.5 rounded-full"
                />
              ) : null}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
};
