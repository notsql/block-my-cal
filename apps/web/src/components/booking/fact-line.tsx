import { useFormat } from "@/components/use-format";

import type { EventFact, EventWithFacts } from "./event-fact";
import { factText } from "./event-fact";
import { factIcon } from "./fact-icon";
import { IconLine } from "./icon-line";

export const FactLine = ({
  className,
  event,
  fact,
}: {
  className?: string;
  event: EventWithFacts;
  fact: EventFact;
}) => {
  const format = useFormat();

  return (
    <IconLine className={className} icon={factIcon(fact, event.format)}>
      {factText(event, fact, format)}
    </IconLine>
  );
};
