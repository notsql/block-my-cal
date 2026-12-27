import type { AnswerValue, FormItem } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@bmc/ui/components/field";
import { cn } from "@bmc/ui/lib/utils";
import type { Ref } from "react";
import { useId } from "react";

import { QuestionControl } from "./question-control";

const TEXT_KINDS: FormItemKind[] = [
  FormItemKind.ShortText,
  FormItemKind.LongText,
];

export const QuestionField = ({
  error,
  helpRef,
  isLarge = false,
  item,
  onChange,
  placeholder,
  textClassName,
  value,
}: {
  error: string | undefined;
  // The help text, when there is some.
  helpRef?: Ref<HTMLParagraphElement>;
  // Larger question text.
  isLarge?: boolean;
  item: FormItem;
  onChange: (itemId: string, value: AnswerValue | undefined) => void;
  // In a text question while it is empty.
  placeholder?: string;
  // For the question and its help text.
  textClassName?: string;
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

  const labelClass = cn(isLarge && "text-base", textClassName);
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
        <FieldLabel className={labelClass} htmlFor={id}>
          {label}
        </FieldLabel>
      ) : (
        <FieldTitle className={labelClass} id={labelId}>
          {label}
        </FieldTitle>
      )}
      {hasHelp ? (
        <FieldDescription
          className={cn("wrap-break-word whitespace-pre-line", textClassName)}
          id={helpId}
          ref={helpRef}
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
        placeholder={placeholder}
        value={value}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
};
