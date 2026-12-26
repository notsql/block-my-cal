import type { FormItem } from "@bmc/models/form-item";
import { Separator } from "@bmc/ui/components/separator";

import { formSections } from "@/components/booking/form-answers";
import { QuestionFields } from "@/components/booking/question-fields";
import type { AnswersState } from "@/components/booking/use-answers";

// The whole form on one page, ahead of the numbered choices.
export const AnswersFields = ({
  answers,
  form,
}: {
  answers: AnswersState;
  form: FormItem[];
}) => {
  const { details, sections } = formSections(form);
  const shared = {
    answers: answers.answers,
    errors: answers.errors,
    onChange: answers.change,
  };

  return (
    <>
      {details.length === 0 ? null : (
        <QuestionFields {...shared} items={details} />
      )}
      {sections.map(({ questions, section }) => (
        <section
          aria-labelledby={section.id}
          className="flex flex-col gap-6"
          key={section.id}
        >
          <div className="flex flex-col gap-1">
            <h2
              className="text-base font-semibold wrap-break-word"
              id={section.id}
            >
              {section.label}
            </h2>
            {section.description === "" ? null : (
              <p className="text-muted-foreground max-w-prose text-sm wrap-break-word whitespace-pre-line">
                {section.description}
              </p>
            )}
          </div>
          {questions.length === 0 ? null : (
            <QuestionFields {...shared} items={questions} />
          )}
        </section>
      ))}
      <Separator />
    </>
  );
};
