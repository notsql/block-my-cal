import {
  Field,
  FieldContent,
  FieldLabel,
  FieldTitle,
} from "@bmc/ui/components/field";
import type { ReactNode } from "react";

// Drawn like a choice of shadcn's Questionnaire, which cannot be used itself: it is a form of
// its own. The whole card is the label, so anywhere on it picks the option.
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
  <FieldLabel
    className="border-input has-data-checked:border-primary/40 has-data-checked:bg-muted dark:has-data-checked:border-primary/40 dark:has-data-checked:bg-muted dark:bg-input/20 cursor-pointer shadow-xs transition-colors *:data-[slot=field]:px-4 *:data-[slot=field]:py-3.5"
    htmlFor={id}
  >
    <Field orientation="horizontal">
      {children}
      <FieldContent className="min-w-0">
        <FieldTitle className="max-w-full font-normal">
          <span className="min-w-0 wrap-break-word">{label}</span>
        </FieldTitle>
      </FieldContent>
    </Field>
  </FieldLabel>
);
