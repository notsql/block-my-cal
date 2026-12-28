import { Field, FieldError, FieldLabel } from "@bmc/ui/components/field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@bmc/ui/components/input-otp";
import type { KeyboardEvent } from "react";
import { Fragment, useEffect, useId, useRef } from "react";

import { CODE_LENGTH, ONLY_DIGITS, withoutSpaces } from "./email-code";
import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";

// Two groups are easier to read than one long row.
const GROUPS = [
  [0, 1, 2],
  [3, 4, 5],
];

// Enter has nothing to add: the last digit has already sent the code.
const ignoreEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter") {
    event.preventDefault();
  }
};

// An emailed code, a box to each digit. Its label is only for screen readers.
export const CodeField = ({
  isDisabled = false,
  label,
  onComplete,
}: {
  isDisabled?: boolean;
  label: string;
  // Every digit is in, whether typed, pasted or autofilled.
  onComplete: () => void;
}) => {
  const field = useFieldContext<string>();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;

  // Takes the keyboard as it appears, and again once enabled: a browser takes it from a disabled
  // input.
  useEffect(() => {
    if (!isDisabled) {
      inputRef.current?.focus();
    }
  }, [isDisabled]);

  return (
    <Field data-invalid={invalid}>
      <FieldLabel className="sr-only" htmlFor={id}>
        {label}
      </FieldLabel>
      <InputOTP
        aria-invalid={invalid}
        autoComplete="one-time-code"
        containerClassName="gap-0.5 sm:gap-2"
        disabled={isDisabled}
        id={id}
        inputMode="numeric"
        maxLength={CODE_LENGTH}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={field.handleChange}
        onComplete={onComplete}
        onKeyDown={ignoreEnter}
        pasteTransformer={withoutSpaces}
        pattern={ONLY_DIGITS}
        ref={inputRef}
        value={field.state.value}
      >
        {GROUPS.map((boxes, position) => (
          <Fragment key={boxes[0]}>
            {position === 0 ? null : <InputOTPSeparator aria-hidden="true" />}
            <InputOTPGroup>
              {boxes.map((index) => (
                <InputOTPSlot
                  aria-invalid={invalid}
                  className="size-10 text-xl tabular-nums sm:size-12"
                  index={index}
                  key={index}
                />
              ))}
            </InputOTPGroup>
          </Fragment>
        ))}
      </InputOTP>
      <FieldError errors={messages} />
    </Field>
  );
};
