import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import type { AnswerValue, FormItem } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import { Input } from "@bmc/ui/components/input";
import { Textarea } from "@bmc/ui/components/textarea";
import type { ChangeEvent } from "react";

import { itemPattern } from "./item-pattern";
import { ManyChoices } from "./many-choices";
import { OneChoice } from "./one-choice";

const YES_NO = [
  { label: "Yes", value: true },
  { label: "No", value: false },
];

const INPUT_MODES = {
  Email: "email",
  Link: "url",
  Number: "numeric",
  "Phone number": "tel",
} as const;

// The keyboard a phone brings up; the usual one for any other pattern.
const inputModeFor = (item: FormItem) => {
  const format = ANSWER_FORMATS.find(
    ({ pattern }) => pattern === itemPattern(item)
  );

  return format && INPUT_MODES[format.label];
};

export const QuestionControl = ({
  describedBy,
  id,
  invalid,
  item,
  labelId,
  onChange,
  placeholder,
  value,
}: {
  describedBy: string | undefined;
  id: string;
  invalid: boolean;
  item: FormItem;
  labelId: string;
  onChange: (value: AnswerValue | undefined) => void;
  placeholder?: string;
  value: AnswerValue | undefined;
}) => {
  if (item.kind === FormItemKind.MultiChoice) {
    return (
      <ManyChoices
        allowOther={item.allowOther}
        describedBy={describedBy}
        id={id}
        invalid={invalid}
        onChange={onChange}
        options={item.options}
        picks={Array.isArray(value) ? value : []}
        question={item.label}
      />
    );
  }

  if (
    item.kind === FormItemKind.SingleChoice ||
    item.kind === FormItemKind.YesNo
  ) {
    return (
      <OneChoice
        allowOther={item.allowOther}
        choices={
          item.kind === FormItemKind.YesNo
            ? YES_NO
            : item.options.map((option) => ({ label: option, value: option }))
        }
        describedBy={describedBy}
        id={id}
        invalid={invalid}
        labelId={labelId}
        onChange={onChange}
        question={item.label}
        required={item.required}
        value={value}
      />
    );
  }

  const textProps = {
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
    id,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange(event.target.value);
    },
    placeholder,
    required: item.required,
    value: typeof value === "string" ? value : "",
  };

  return item.kind === FormItemKind.LongText ? (
    <Textarea {...textProps} />
  ) : (
    <Input {...textProps} inputMode={inputModeFor(item)} type="text" />
  );
};
