import type { AnswerValue, FormItem } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@bmc/ui/components/field";
import { useId } from "react";

import { QuestionControl } from "./question-control";

const TEXT_KINDS: FormItemKind[] = [
  FormItemKind.ShortText,
  FormItemKind.LongText,
];

export const QuestionField = ({
  error,
  item,
  onChange,
  value,
}: {
  error: string | undefined;
  item: FormItem;
  onChange: (itemId: string, value: AnswerValue | undefined) => void;
  value: AnswerValue | undefined;
}) => {
  const id = useId();
  const labelId = `${id}-label`;
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  const hasHelp = item.description !== "";
  const invalid = error !== undefined;
  const describedBy =
    [hasHelp ? helpId : "", invalid ? errorId : ""].join(" ").trim() ||
    undefined;

  // Checkboxes have no group of their own, so the field is theirs.
  const groupProps =
    item.kind === FormItemKind.MultiChoice
      ? { "aria-describedby": describedBy, "aria-labelledby": labelId }
      : {};

  const label = (
    <span className="min-w-0 wrap-break-word">
      {item.label}
      {item.required ? null : (
        <span className="text-muted-foreground font-normal"> (optional)</span>
      )}
    </span>
  );

  return (
    <Field data-invalid={invalid} {...groupProps}>
      {TEXT_KINDS.includes(item.kind) ? (
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
      ) : (
        <FieldTitle id={labelId}>{label}</FieldTitle>
      )}
      {hasHelp ? (
        <FieldDescription
          className="wrap-break-word whitespace-pre-line"
          id={helpId}
        >
          {item.description}
        </FieldDescription>
      ) : null}
      <QuestionControl
        describedBy={describedBy}
        id={id}
        invalid={invalid}
        item={item}
        labelId={labelId}
        onChange={(next) => onChange(item.id, next)}
        value={value}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
};
