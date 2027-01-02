import { useState } from "react";

import { SlideFrom } from "@/components/slide-from";
import { StepSlide } from "@/components/step-slide";

import { CodeStep } from "./code-step";
import { EmailStep } from "./email-step";
import { LoginStep } from "./login-steps";
import { arrivalMessage } from "./sign-in-errors";

const STEPS = {
  [LoginStep.Email]: EmailStep,
  [LoginStep.Code]: CodeStep,
};

const SLIDES = {
  [LoginStep.Email]: SlideFrom.Start,
  [LoginStep.Code]: SlideFrom.End,
};

export const LoginPanel = ({
  redirect,
  error,
}: {
  redirect?: string;
  error?: string;
}) => {
  const [step, setStep] = useState<LoginStep>(LoginStep.Email);
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(
    error === undefined ? null : arrivalMessage(error)
  );
  const [moved, setMoved] = useState(false);
  const Step = STEPS[step];

  const goTo = (next: LoginStep, address: string) => {
    setFormError(null);
    setEmail(address);
    setStep(next);
    setMoved(true);
  };

  return (
    <StepSlide from={moved ? SLIDES[step] : undefined} key={step}>
      <Step
        email={email}
        formError={formError}
        onError={setFormError}
        onStep={goTo}
        redirect={redirect}
        takesFocus={moved}
      />
    </StepSlide>
  );
};
