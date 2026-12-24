import { useState } from "react";

import { CodeStep } from "./code-step";
import { EmailStep } from "./email-step";
import { LoginStep } from "./login-steps";
import { PasswordStep } from "./password-step";
import { arrivalMessage } from "./sign-in-errors";

const STEPS = {
  [LoginStep.Email]: EmailStep,
  [LoginStep.Code]: CodeStep,
  [LoginStep.Password]: PasswordStep,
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
    <Step
      email={email}
      formError={formError}
      onError={setFormError}
      onStep={goTo}
      redirect={redirect}
      takesFocus={moved}
    />
  );
};
