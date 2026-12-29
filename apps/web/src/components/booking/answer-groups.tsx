import type { FormItem, GuestAnswer } from "@bmc/models/form-item";

import { AnswerRows } from "./answer-rows";
import { groupAnswers } from "./group-answers";

const LIST_CLASS = "flex flex-col gap-5";

// A guest's answers under the form's sections, as both they and the organisers read them.
export const AnswerGroups = ({
  answers,
  form,
}: {
  answers: GuestAnswer[];
  form: FormItem[];
}) => {
  const { groups, loose } = groupAnswers(form, answers);

  return (
    <div className="flex flex-col gap-10">
      {loose.length === 0 ? null : (
        <dl className={LIST_CLASS}>
          <AnswerRows answers={loose} />
        </dl>
      )}
      {groups.map((group) => (
        <div className="flex flex-col gap-5" key={group.id}>
          <h4 className="text-base font-semibold wrap-break-word">
            {group.label}
          </h4>
          <dl className={LIST_CLASS}>
            <AnswerRows answers={group.answers} />
          </dl>
        </div>
      ))}
    </div>
  );
};
