import { EventAccess, EventFormat, EventMode } from "@bmc/models/event";
import { z } from "zod";

import {
  eventProcedure,
  organiserProcedure,
  protectedProcedure,
  publicProcedure,
} from "../index";
import { idSchema } from "../lib/id";
import {
  closeEvent,
  createEvent,
  getEvent,
  getPublicEvent,
  listEventsForUser,
  openEvent,
} from "../services/event.service";
import { getDashboard } from "../services/event-dashboard.service";
import { updateEventWithRepairs } from "../services/meeting-repair.service";
import { deleteEventAndMeetings } from "../services/meeting-status.service";

const MAX_NAME_LENGTH = 200;
const MIN_SLOT_MINUTES = 5;
const MAX_SLOT_MINUTES = 480;

const isTimeZone = (timeZone: string): boolean => {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", { timeZone });

    return formatter.resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
};

const settingsShape = {
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  slotMinutes: z
    .number()
    .int()
    .min(MIN_SLOT_MINUTES)
    .max(MAX_SLOT_MINUTES)
    .multipleOf(MIN_SLOT_MINUTES),
  mode: z.enum(EventMode),
  format: z.enum(EventFormat),
  access: z.enum(EventAccess),
  groupCap: z.number().int().min(1),
  hostsPerTeam: z.number().int().min(1),
  maxTeams: z.number().int().min(1).nullable(),
  requireRoom: z.boolean(),
  timeZone: z.string().refine(isTimeZone, "Unknown time zone"),
  startsOn: z.iso.date(),
  endsOn: z.iso.date().nullable(),
  bulkDeadline: z.date().nullable(),
  autoReassign: z.boolean(),
};

const endsOnOrAfterStart = (settings: {
  startsOn: string;
  endsOn: string | null;
}): boolean => settings.endsOn === null || settings.endsOn >= settings.startsOn;

const deadlineOnlyInBulk = (settings: {
  mode: string;
  bulkDeadline: Date | null;
}): boolean =>
  (settings.mode === EventMode.Bulk) === (settings.bulkDeadline !== null);

const endsOnRule = {
  message: "The end date must be on or after the start date",
  path: ["endsOn"],
};
const deadlineRule = {
  message: "Bulk mode needs a deadline, and only bulk mode has one",
  path: ["bulkDeadline"],
};

const createInput = z
  .object(settingsShape)
  .refine(endsOnOrAfterStart, endsOnRule)
  .refine(deadlineOnlyInBulk, deadlineRule);

const updateInput = z
  .object({ eventId: idSchema("evt"), ...settingsShape })
  .refine(endsOnOrAfterStart, endsOnRule)
  .refine(deadlineOnlyInBulk, deadlineRule);

const eventIdInput = z.object({ eventId: idSchema("evt") });

export const eventController = {
  list: protectedProcedure.handler(
    async ({ context }) =>
      await listEventsForUser(context.db, context.session.user.id)
  ),
  create: protectedProcedure
    .input(createInput)
    .handler(
      async ({ context, input }) =>
        await createEvent(context.db, context.session.user, input)
    ),
  get: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await getEvent(context.db, context.member.eventId)
    ),
  update: eventProcedure.input(updateInput).handler(
    async ({ context, input: { eventId: _eventId, ...settings } }) =>
      await updateEventWithRepairs(context.db, {
        eventId: context.member.eventId,
        settings,
        replyTo: context.member.email,
        now: new Date(),
      })
  ),
  open: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await openEvent(context.db, context.member.eventId)
    ),
  close: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await closeEvent(context.db, context.member.eventId)
    ),
  // Phase 2 has no sent meetings yet; cancelling them before the delete lands with the meeting module.
  delete: organiserProcedure
    .input(eventIdInput)
    .handler(async ({ context }) => {
      await deleteEventAndMeetings(context.db, {
        eventId: context.member.eventId,
        replyTo: context.member.email,
        now: new Date(),
      });
    }),
  dashboard: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await getDashboard(context.db, context.member.eventId)
    ),
  getPublic: publicProcedure
    .input(z.object({ slug: z.string().min(1) }))
    .handler(
      async ({ context, input }) => await getPublicEvent(context.db, input.slug)
    ),
};
