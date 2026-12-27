import { Input } from "@bmc/ui/components/input";
import type { ChangeEvent } from "react";

// Where a guest types an answer that is not among the options.
export const OtherText = ({
  autoFocus,
  describedBy,
  invalid,
  onChange,
  question,
  value,
}: {
  autoFocus: boolean;
  describedBy: string | undefined;
  invalid: boolean;
  onChange: (text: string) => void;
  question: string;
  value: string;
}) => {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
  };

  return (
    <Input
      aria-describedby={describedBy}
      aria-invalid={invalid}
      aria-label={`Other answer to ${question}`}
      autoFocus={autoFocus}
      onChange={handleChange}
      type="text"
      value={value}
    />
  );
};
