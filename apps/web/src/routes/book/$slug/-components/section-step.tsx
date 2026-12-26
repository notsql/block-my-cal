import { Button } from "@bmc/ui/components/button";

import type { FormSection } from "@/components/booking/form-answers";
import { QuestionFields } from "@/components/booking/question-fields";
import { StepHeading } from "@/components/booking/step-heading";
import type { AnswersState } from "@/components/booking/use-answers";

import { SECTION_HEADING_ID } from "./form-steps";
import { StepActions } from "./step-actions";

// One section of the event's form.
export const SectionStep = ({
  answers,
  onBack,
  part: { questions, section },
  step,
}: {
  answers: AnswersState;
  onBack: () => void;
  part: FormSection;
  step: number;
}) => (
  <section aria-labelledby={SECTION_HEADING_ID} className="flex flex-col gap-6">
    <div className="flex flex-col gap-1">
      <StepHeading focusable id={SECTION_HEADING_ID} step={step}>
        <span className="min-w-0 wrap-break-word">{section.label}</span>
      </StepHeading>
      {section.description === "" ? null : (
        <p className="text-muted-foreground max-w-prose text-sm wrap-break-word whitespace-pre-line">
          {section.description}
        </p>
      )}
    </div>
    {questions.length === 0 ? null : (
      <QuestionFields
        answers={answers.answers}
        errors={answers.errors}
        items={questions}
        onChange={answers.change}
      />
    )}
    <StepActions onBack={onBack}>
      <Button type="submit">Next</Button>
    </StepActions>
  </section>
);
