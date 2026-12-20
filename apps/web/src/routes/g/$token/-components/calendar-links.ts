// A confirmed meeting as the guest's own calendar takes it: Google's and Outlook's new
// event pages, or an iCalendar file for everything else.
export interface CalendarEntry {
  details: string;
  endsAt: Date;
  location: string | null;
  startsAt: Date;
  title: string;
}

const ICS_LINE_LIMIT = 75;
const BASIC_FORMAT = /[-:]|\.\d{3}/gu;
const ICS_SPECIAL = /[\\;,]/gu;
const NEWLINE = /\r?\n/gu;

// 2027-01-09T02:00:00.000Z → 20270109T020000Z
const basicUtc = (instant: Date): string =>
  instant.toISOString().replaceAll(BASIC_FORMAT, "");

const withLocation = (
  params: Record<string, string>,
  key: string,
  location: string | null
): URLSearchParams => {
  const search = new URLSearchParams(params);

  if (location !== null) {
    search.set(key, location);
  }

  return search;
};

export const googleCalendarUrl = (entry: CalendarEntry): string => {
  const url = new URL("https://calendar.google.com/calendar/render");
  url.search = withLocation(
    {
      action: "TEMPLATE",
      text: entry.title,
      dates: `${basicUtc(entry.startsAt)}/${basicUtc(entry.endsAt)}`,
      details: entry.details,
    },
    "location",
    entry.location
  ).toString();

  return url.toString();
};

export const outlookCalendarUrl = (entry: CalendarEntry): string => {
  const url = new URL("https://outlook.live.com/calendar/0/action/compose");
  url.search = withLocation(
    {
      subject: entry.title,
      startdt: entry.startsAt.toISOString(),
      enddt: entry.endsAt.toISOString(),
      body: entry.details,
    },
    "location",
    entry.location
  ).toString();

  return url.toString();
};

const escapeText = (text: string): string =>
  text
    .replaceAll(ICS_SPECIAL, (special) => `\\${special}`)
    .replaceAll(NEWLINE, "\\n");

// RFC 5545 caps a line at 75 octets; longer ones continue on lines starting with a space.
const fold = (line: string): string => {
  if (line.length <= ICS_LINE_LIMIT) {
    return line;
  }

  const parts = [line.slice(0, ICS_LINE_LIMIT)];

  for (let at = ICS_LINE_LIMIT; at < line.length; at += ICS_LINE_LIMIT - 1) {
    parts.push(` ${line.slice(at, at + ICS_LINE_LIMIT - 1)}`);
  }

  return parts.join("\r\n");
};

export const icsFile = (
  entry: CalendarEntry,
  stamp: { stampedAt: Date; uid: string }
): string =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Block My Cal//Guest booking//EN",
    "BEGIN:VEVENT",
    `UID:${stamp.uid}`,
    `DTSTAMP:${basicUtc(stamp.stampedAt)}`,
    `DTSTART:${basicUtc(entry.startsAt)}`,
    `DTEND:${basicUtc(entry.endsAt)}`,
    `SUMMARY:${escapeText(entry.title)}`,
    ...(entry.location === null
      ? []
      : [`LOCATION:${escapeText(entry.location)}`]),
    `DESCRIPTION:${escapeText(entry.details)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
