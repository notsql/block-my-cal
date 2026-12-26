import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Textarea } from "@bmc/ui/components/textarea";
import type { ChangeEvent } from "react";
import { useId, useState } from "react";

import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";

import { parseAllowedEmails } from "./email-rules";

const oneEach = (entries: string[]): string => entries.join("\n");

// Who can book through the open link. The form holds the entries; the text stays as typed.
export const AllowedEmailsField = () => {
  const field = useFieldContext<string[] | undefined>();
  const id = useId();
  const saved = oneEach(field.state.value ?? []);
  const [typed, setTyped] = useState(saved);
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  // They part only when the form changes underneath, as when changes are discarded.
  const text = oneEach(parseAllowedEmails(typed)) === saved ? typed : saved;
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setTyped(event.target.value);
    field.handleChange(parseAllowedEmails(event.target.value));
  };

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>Allowed emails</FieldLabel>
      <Textarea
        aria-describedby={invalid ? `${helpId} ${errorId}` : helpId}
        aria-invalid={invalid}
        autoCapitalize="none"
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={handleChange}
        spellCheck={false}
        value={text}
      />
      <FieldDescription id={helpId}>
        One per line: an address like name@example.com, or a whole domain like
        @example.com. Leave empty to let anyone book. People you invite can
        always book.
      </FieldDescription>
      <FieldError errors={messages} id={errorId} />
    </Field>
  );
};
