import type { EventWithFacts } from "./event-fact";
import { eventFacts } from "./event-fact";
import { FactLine } from "./fact-line";

// When an event runs and how its meetings go, listed under its name.
export const EventDetails = ({ event }: { event: EventWithFacts }) => (
  <ul aria-label="Event details" className="flex flex-col gap-2">
    {eventFacts(event).map((fact) => (
      <li key={fact}>
        <FactLine event={event} fact={fact} />
      </li>
    ))}
  </ul>
);
