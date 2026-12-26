import {
  Field,
  FieldContent,
  FieldLabel,
  FieldTitle,
} from "@bmc/ui/components/field";
import type { ReactNode } from "react";

// The whole card is the label, so anywhere on it picks the option.
export const ChoiceOption = ({
  children,
  id,
  label,
}: {
  // The radio or checkbox, with the same id.
  children: ReactNode;
  id: string;
  label: string;
}) => (
  <FieldLabel htmlFor={id}>
    <Field orientation="horizontal">
      {children}
      <FieldContent className="min-w-0">
        <FieldTitle className="max-w-full">
          <span className="min-w-0 wrap-break-word">{label}</span>
        </FieldTitle>
      </FieldContent>
    </Field>
  </FieldLabel>
);
