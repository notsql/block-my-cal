import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { AnswerValue, FormItem } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import type { GuestView } from "@bmc/models/guest";
import { VisibleGuestStatus } from "@bmc/models/guest";
import type { TimeRange } from "@bmc/models/time-range";

import type { SheetColumn, SheetTable } from "../lib/sheet-table";
import { clockFor, cutText, serialDateOf } from "../lib/sheet-table";
import { listForm } from "./form.service";
import { listGuests } from "./guest.service";
import { listEventAnswers } from "./guest-answer.service";
import { listTeams } from "./team.service";

// The event's guests with their choices and answers as a typed table, the same on a Google
// Sheet and in an Excel workbook.

// As the web app names them.
const STATUS_LABELS: Record<VisibleGuestStatus, string> = {
  [VisibleGuestStatus.Invited]: "Invited",
  [VisibleGuestStatus.Submitted]: "Unscheduled",
  [VisibleGuestStatus.Drafted]: "Scheduled",
  [VisibleGuestStatus.Sent]: "Contacted",
  [VisibleGuestStatus.Accepted]: "Confirmed",
  [VisibleGuestStatus.Unassigned]: "No slot found",
  [VisibleGuestStatus.Cancelled]: "Cancelled",
};

const FIXED_COLUMNS: SheetColumn[] = [
  { name: "Name", type: "text" },
  { name: "Email", type: "text" },
  { name: "Status", type: "choice", options: Object.values(STATUS_LABELS) },
  { name: "Teams", type: "text" },
  { name: "Submitted", type: "date" },
  { name: "Times picked", type: "text" },
];

// The label, or "Label (2)" and so on once it is taken in any case, within the limit.
const freeName = (
  label: string,
  taken: Set<string>,
  maxLength: number
): string => {
  let name = cutText(label, maxLength);
  let count = 2;

  while (taken.has(name.toLowerCase())) {
    const suffix = ` (${count})`;
    name = `${cutText(label, maxLength - suffix.length)}${suffix}`;
    count += 1;
  }

  return name;
};

const questionColumns = (
  questions: FormItem[],
  maxLength: number
): SheetColumn[] => {
  const taken = new Set(FIXED_COLUMNS.map(({ name }) => name.toLowerCase()));

  return questions.map(({ label }) => {
    const name = freeName(label, taken, maxLength);
    taken.add(name.toLowerCase());

    return { name, type: "text" };
  });
};

const toText = (value: AnswerValue | undefined): string => {
  if (value === undefined) {
    return "";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return Array.isArray(value) ? value.join(", ") : value;
};

// "11/01/2027 09:30 – 12:00" for each range of times picked. One running past midnight names
// the day it ends on too.
const timesFormatter = ({ timeZone }: Event) => {
  const clock = clockFor(timeZone);
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return ({ endsAt, startsAt }: TimeRange): string => {
    const startDay = day.format(startsAt);
    // Ending at midnight is still the day before.
    const endDay = day.format(endsAt.getTime() - 1);
    const end =
      endDay === startDay
        ? clock.format(endsAt)
        : `${day.format(endsAt)} ${clock.format(endsAt)}`;

    return `${startDay} ${clock.format(startsAt)} – ${end}`;
  };
};

const toRow = (
  found: GuestView,
  context: {
    answers: Map<string, AnswerValue> | undefined;
    formatTimes: (range: TimeRange) => string;
    questions: FormItem[];
    teamNames: Map<string, string>;
    timeZone: string;
  }
): (number | string)[] => [
  found.name,
  found.email,
  STATUS_LABELS[found.status],
  found.teamIds.map((id) => context.teamNames.get(id) ?? "").join(", "),
  found.submittedAt ? serialDateOf(found.submittedAt, context.timeZone) : "",
  found.times.map(context.formatTimes).join(", "),
  ...context.questions.map(({ id }) => toText(context.answers?.get(id))),
];

export const responseTable = async (
  db: Database,
  found: Event,
  // The longest column name the service takes.
  maxNameLength = Number.POSITIVE_INFINITY
): Promise<SheetTable> => {
  const [guests, form, teams, answers] = await Promise.all([
    listGuests(db, found.id),
    listForm(db, found.id),
    listTeams(db, found.id),
    listEventAnswers(db, found.id),
  ]);
  const questions = form.filter(({ kind }) => kind !== FormItemKind.Section);
  const context = {
    formatTimes: timesFormatter(found),
    questions,
    teamNames: new Map(teams.map(({ id, name }) => [id, name])),
    timeZone: found.timeZone,
  };

  return {
    columns: [...FIXED_COLUMNS, ...questionColumns(questions, maxNameLength)],
    rows: guests.map((one) =>
      toRow(one, { ...context, answers: answers.get(one.id) })
    ),
  };
};
