import { z } from "zod";

import type { FormItem } from "./form-item";
import type { VisibleGuestStatus } from "./guest";

export const EventMode = {
  Immediate: "immediate",
  Bulk: "bulk",
} as const;
export type EventMode = (typeof EventMode)[keyof typeof EventMode];

export const EventFormat = {
  Online: "online",
  InPerson: "in_person",
  Hybrid: "hybrid",
} as const;
export type EventFormat = (typeof EventFormat)[keyof typeof EventFormat];

export const EventAccess = {
  Open: "open",
  InviteOnly: "invite_only",
} as const;
export type EventAccess = (typeof EventAccess)[keyof typeof EventAccess];

export const EventStatus = {
  Draft: "draft",
  Open: "open",
  Closed: "closed",
} as const;
export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus];

// What guests may change in a booking, where their address is proven. Teams count as times.
export const ChangeScope = {
  Nothing: "nothing",
  TimesOnly: "times_only",
  TimesAndAnswers: "times_and_answers",
} as const;
export type ChangeScope = (typeof ChangeScope)[keyof typeof ChangeScope];

const MAX_NAME_LENGTH = 200;
const MIN_SLOT_MINUTES = 5;
const MAX_SLOT_MINUTES = 480;
const SLOT_RULE = `Interviews run ${MIN_SLOT_MINUTES} to ${MAX_SLOT_MINUTES} minutes, in steps of ${MIN_SLOT_MINUTES}`;

const clockTimeSchema = z.iso.time({
  precision: -1,
  message: "Enter a time like 09:30",
});

const isTimeZone = (timeZone: string): boolean => {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", { timeZone });

    return formatter.resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
};

const MAX_ALLOWED_EMAILS = 500;

const isAddressOrDomain = (entry: string): boolean =>
  z.email().safeParse(entry.startsWith("@") ? `name${entry}` : entry).success;

const allowedEmailsSchema = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .refine(
        isAddressOrDomain,
        "Enter an address like name@example.com or a domain like @example.com"
      )
  )
  .max(MAX_ALLOWED_EMAILS, `Add at most ${MAX_ALLOWED_EMAILS} addresses`)
  .transform((entries) => [...new Set(entries)]);

export const MAX_FORM_MESSAGE_LENGTH = 5000;

// What guests read before they start the form. Empty for no message.
export const formMessageSchema = z
  .string()
  .trim()
  .max(
    MAX_FORM_MESSAGE_LENGTH,
    `Keep the message under ${MAX_FORM_MESSAGE_LENGTH + 1} characters`
  );

// What an organiser sets when creating or updating an event. Dates and the
// booking deadline are clock times in the event's own time zone, as typed.
export const eventSettingsShape = {
  name: z
    .string()
    .trim()
    .min(1, "Give your event a name")
    .max(MAX_NAME_LENGTH, `Keep the name under ${MAX_NAME_LENGTH} characters`),
  slotMinutes: z
    .number(SLOT_RULE)
    .int(SLOT_RULE)
    .min(MIN_SLOT_MINUTES, SLOT_RULE)
    .max(MAX_SLOT_MINUTES, SLOT_RULE)
    .multipleOf(MIN_SLOT_MINUTES, SLOT_RULE),
  mode: z.enum(EventMode),
  format: z.enum(EventFormat),
  access: z.enum(EventAccess),
  groupCap: z.number().int().min(1, "Allow at least one guest per meeting"),
  hostsPerTeam: z.number().int().min(1, "Ask for at least one host per team"),
  maxTeams: z
    .number()
    .int()
    .min(1, "Let guests pick at least one team")
    .nullable(),
  requireRoom: z.boolean(),
  timeZone: z.string().refine(isTimeZone, "Choose a time zone from the list"),
  startsOn: z.iso.date("Choose a start date"),
  endsOn: z.iso.date("Choose an end date").nullable(),
  // When bookings close, whatever the mode; null for never. "2027-01-20T18:00": minutes, no
  // zone. The server turns it into an exact moment.
  bulkDeadline: z.iso
    .datetime({ local: true, precision: -1, message: "Choose a date and time" })
    .nullable(),
  autoReassign: z.boolean(),
  allowedEmails: allowedEmailsSchema,
  verifyEmail: z.boolean(),
  // Whether guests who have booked can change their times after the deadline.
  allowLateChanges: z.boolean(),
  // The working hours guests can book within, the same on every day; null for no limit on that
  // side.
  startTime: clockTimeSchema.nullable(),
  endTime: clockTimeSchema.nullable(),
  // What guests read once they have booked. Empty for no message.
  thankYouMessage: formMessageSchema,
  // What guests can change in a booking, where their address is proven. Left out by an older web
  // app: what is stored then stays.
  changeScope: z.enum(ChangeScope).optional(),
};

interface EventSpan {
  endsOn: string | null;
  endTime: string | null;
  startsOn: string;
  startTime: string | null;
}

const endsAfterItStarts = ({ endTime, startTime }: EventSpan): boolean =>
  !(startTime && endTime) || endTime > startTime;

// The rules that span fields; the update input reuses them around its own shape.
export const withEventRules = <Schema extends z.ZodType<EventSpan>>(
  schema: Schema
) =>
  schema
    .refine(
      (settings) =>
        settings.endsOn === null || settings.endsOn >= settings.startsOn,
      { message: "End on or after the start date", path: ["endsOn"] }
    )
    .refine(endsAfterItStarts, {
      message: "End after the start time",
      path: ["endTime"],
    });

export const eventSettingsSchema = withEventRules(z.object(eventSettingsShape));

export type EventSettings = z.infer<typeof eventSettingsSchema>;

// What a guest sees on the booking page, with the teams to choose from.
export interface PublicEvent {
  access: EventAccess;
  allowLateChanges: boolean;
  bulkDeadline: Date | null;
  // What guests really can change: nothing, whatever the organiser chose, unless their address
  // is proven.
  changeScope: ChangeScope;
  endsOn: string | null;
  // "HH:mm", when each day's working hours end; null for no limit.
  endTime: string | null;
  // In order.
  form: FormItem[];
  format: EventFormat;
  // Empty for none.
  formMessage: string;
  maxTeams: number | null;
  mode: EventMode;
  name: string;
  publicSlug: string;
  slotMinutes: number;
  startsOn: string;
  // "HH:mm", when each day's working hours start; null for no limit.
  startTime: string | null;
  status: EventStatus;
  teams: { id: string; name: string }[];
  // What guests read once they have booked, empty for none.
  thankYouMessage: string;
  timeZone: string;
  // Whether an address must be verified before it books through the open link.
  verifyEmail: boolean;
}

// What an organiser sees first: where guests stand, how busy each host is, and what to fix.
export interface EventDashboard {
  guestCounts: Record<VisibleGuestStatus, number>;
  hostLoads: { email: string; meetingCount: number; memberId: string }[];
  meetingsNeedingAttention: string[];
}
