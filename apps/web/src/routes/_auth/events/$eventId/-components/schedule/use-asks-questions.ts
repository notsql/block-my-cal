import { useQuery } from "@tanstack/react-query";

import { hasQuestions } from "@/components/booking/form-answers";
import { orpc } from "@/utils/orpc";

// Whether the event's form has any questions, so whether its guests have answers to view.
export const useAsksQuestions = (eventId: string): boolean => {
  const { data = false } = useQuery({
    ...orpc.form.get.queryOptions({ input: { eventId } }),
    select: hasQuestions,
  });

  return data;
};
