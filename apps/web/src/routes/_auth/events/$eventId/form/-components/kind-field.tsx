import type { FormItemKind } from "@bmc/models/form-item";
import { Field, FieldDescription, FieldLabel } from "@bmc/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { useId } from "react";

import { useFieldContext } from "@/components/form/form-context";

import { QUESTION_KINDS } from "./kind-labels";

export const KindField = ({ isFixed }: { isFixed: boolean }) => {
  const field = useFieldContext<FormItemKind>();
  const id = useId();
  const helpId = `${id}-help`;
  const handleChange = (picked: unknown) => {
    const kind = QUESTION_KINDS.find(({ value }) => value === picked);

    if (kind !== undefined) {
      field.handleChange(kind.value);
    }
  };

  return (
    <Field>
      <FieldLabel htmlFor={id}>Type</FieldLabel>
      <Select
        disabled={isFixed}
        items={QUESTION_KINDS}
        onValueChange={handleChange}
        value={field.state.value}
      >
        <SelectTrigger
          aria-describedby={isFixed ? helpId : undefined}
          className="w-full"
          id={id}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {QUESTION_KINDS.map(({ label, value }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isFixed ? (
        <FieldDescription id={helpId}>
          Guests have answered this, so its type can't change.
        </FieldDescription>
      ) : null}
    </Field>
  );
};
