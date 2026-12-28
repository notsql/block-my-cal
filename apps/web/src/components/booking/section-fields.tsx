import type { ReactNode } from "react";

import type { FormSection } from "./form-answers";
import { FormMessage } from "./form-message";
import { QuestionFields } from "./question-fields";
import { StepHeading } from "./step-heading";
import type { AnswersState } from "./use-answers";

// One section of the event's form: its title, its description and its questions.
export const SectionFields = ({
  answers,
  children,
  headingId,
  part: { questions, section },
  step,
}: {
  answers: AnswersState;
  children?: ReactNode;
  headingId: string;
  part: FormSection;
  step?: number;
}) => (
  <section aria-labelledby={headingId} className="flex flex-col gap-6">
    <div className="flex flex-col gap-1">
      <StepHeading focusable id={headingId} step={step}>
        <span className="min-w-0 wrap-break-word">{section.label}</span>
      </StepHeading>
      <FormMessage
        className="text-muted-foreground text-sm"
        message={section.description}
      />
    </div>
    {questions.length === 0 ? null : (
      <QuestionFields
        answers={answers.answers}
        errors={answers.errors}
        items={questions}
        onChange={answers.change}
      />
    )}
    {children}
  </section>
);
