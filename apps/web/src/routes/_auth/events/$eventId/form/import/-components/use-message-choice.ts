import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { orpc } from "@/utils/orpc";

// Whether the imported message is wanted. It starts ticked only when it would replace
// nothing, which is settled once: the event loading again never changes the tick.
export const useMessageChoice = (eventId: string, message: string) => {
  const hasMessage = message !== "";
  const [choice, setChoice] = useState<boolean | null>(null);
  const event = useQuery(
    orpc.event.get.queryOptions({
      input: { eventId },
      enabled: hasMessage,
      // A failure shows as the warning that a message may be replaced.
      meta: { showsOwnError: hasMessage },
    })
  );
  const replaces = !event.data || Boolean(event.data.formMessage);

  if (hasMessage && choice === null && !event.isPending) {
    setChoice(!replaces);
  }

  return {
    checked: choice === true,
    isWaiting: hasMessage && choice === null,
    replaces,
    setChecked: setChoice,
  };
};
