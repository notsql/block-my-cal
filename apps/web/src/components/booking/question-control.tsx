import type { AnswerValue, FormItem } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import { Input } from "@bmc/ui/components/input";
import { Textarea } from "@bmc/ui/components/textarea";
import type { ChangeEvent } from "react";

import { ManyChoices } from "./many-choices";
import { OneChoice } from "./one-choice";

const YES_NO = [
  { label: "Yes", value: true },
  { label: "No", value: false },
];

export const QuestionControl = ({
  describedBy,
  id,
  invalid,
  item,
  labelId,
  onChange,
  value,
}: {
  describedBy: string | undefined;
  id: string;
  invalid: boolean;
  item: FormItem;
  labelId: string;
  onChange: (value: AnswerValue | undefined) => void;
  value: AnswerValue | undefined;
}) => {
  if (item.kind === FormItemKind.MultiChoice) {
    return (
      <ManyChoices
        id={id}
        invalid={invalid}
        onChange={onChange}
        options={item.options}
        picks={Array.isArray(value) ? value : []}
      />
    );
  }

  if (
    item.kind === FormItemKind.SingleChoice ||
    item.kind === FormItemKind.YesNo
  ) {
    return (
      <OneChoice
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
    required: item.required,
    value: typeof value === "string" ? value : "",
  };

  return item.kind === FormItemKind.LongText ? (
    <Textarea {...textProps} />
  ) : (
    <Input {...textProps} type="text" />
  );
};
