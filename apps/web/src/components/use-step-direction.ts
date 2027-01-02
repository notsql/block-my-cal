import { useState } from "react";

import { SlideFrom } from "./slide-from";

// Which side a step comes in from, or undefined until the first move.
export const useStepDirection = (step: number): SlideFrom | undefined => {
  const [last, setLast] = useState<{ from?: SlideFrom; step: number }>({
    step,
  });

  if (last.step === step) {
    return last.from;
  }

  const from = step > last.step ? SlideFrom.End : SlideFrom.Start;
  setLast({ from, step });

  return from;
};
