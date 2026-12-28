import { Button } from "@bmc/ui/components/button";

import type { FormSection } from "@/components/booking/form-answers";
import { SectionFields } from "@/components/booking/section-fields";
import { StepActions } from "@/components/booking/step-actions";
import type { AnswersState } from "@/components/booking/use-answers";

import { SECTION_HEADING_ID } from "./form-steps";

// One section of the event's form.
export const SectionStep = ({
  answers,
  onBack,
  part,
  step,
}: {
  answers: AnswersState;
  onBack: () => void;
  part: FormSection;
  step: number;
}) => (
  <SectionFields
    answers={answers}
    headingId={SECTION_HEADING_ID}
    part={part}
    step={step}
  >
    <StepActions onBack={onBack}>
      <Button type="submit">Next</Button>
    </StepActions>
  </SectionFields>
);
