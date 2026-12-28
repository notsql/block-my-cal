import { useFormat } from "@/components/use-format";

import type { Format } from "@/lib/format";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

const noneFreeNote = (canChooseTeams: boolean): string =>
  canChooseTeams
    ? "No interviewers are free for these teams yet. Pick every time you could make and the organiser will find you a meeting, or try other teams."
    : "No interviewers are free yet. Pick every time you could make, and the organiser will find you a meeting.";

// "Showing times when Mechanical and Software are both free."
const sharedNote = (teamNames: string[]): string => {
  const together = teamNames.length === 2 ? "both" : "all";

  return `Showing times when ${list.format(teamNames)} are ${together} free.`;
};

// Why the timetable ends short of the event's dates, so a disabled arrow isn't a mystery.
const edgeNote = (
  span: { firstDay: string; lastDay: string },
  startsOn: string,
  // An event without an end date never ends short.
  endsOn: string | null,
  { formatDayHeading }: Format
): string | null => {
  const before =
    span.firstDay > startsOn
      ? `before ${formatDayHeading(span.firstDay)}`
      : null;
  const after =
    endsOn !== null && span.lastDay < endsOn
      ? `after ${formatDayHeading(span.lastDay)}`
      : null;
  const edges = [before, after].filter((edge) => edge !== null);

  if (edges.length === 0) {
    return null;
  }

  return `No free times ${edges.join(" or ")}.`;
};

// Why the timetable shows the times it does, above it.
export const SlotNotes = ({
  canChooseTeams,
  endsOn,
  isNoneFree,
  span,
  startsOn,
  teamNames,
}: {
  canChooseTeams: boolean;
  endsOn: string | null;
  isNoneFree: boolean;
  span: { firstDay: string; lastDay: string };
  startsOn: string;
  teamNames: string[];
}) => {
  const format = useFormat();

  if (isNoneFree) {
    return <p className="text-sm">{noneFreeNote(canChooseTeams)}</p>;
  }

  const edge = edgeNote(span, startsOn, endsOn, format);

  return (
    <>
      {teamNames.length > 1 ? (
        <p className="text-sm">{sharedNote(teamNames)}</p>
      ) : null}
      {edge === null ? null : (
        <p className="text-muted-foreground text-sm">{edge}</p>
      )}
    </>
  );
};
