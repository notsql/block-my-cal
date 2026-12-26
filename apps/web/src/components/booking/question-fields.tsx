import type { AnswerValue, FormItem } from "@bmc/models/form-item";
import { FieldGroup } from "@bmc/ui/components/field";

import { answerExample } from "./answer-example";
import { QuestionField } from "./question-field";

export const QuestionFields = ({
  answers,
  errors,
  items,
  onChange,
}: {
  answers: Record<string, AnswerValue>;
  // By item ID, as the answers are.
  errors: Record<string, string>;
  // Questions only, never a section.
  items: FormItem[];
  onChange: (itemId: string, value: AnswerValue | undefined) => void;
}) => (
  <FieldGroup className="gap-6">
    {items.map((item) => (
      <QuestionField
        error={errors[item.id]}
        isLarge
        item={item}
        key={item.id}
        onChange={onChange}
        placeholder={answerExample(item)}
        value={answers[item.id]}
      />
    ))}
  </FieldGroup>
);
