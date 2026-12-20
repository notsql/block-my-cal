import {
  eventSettingsSchema,
  eventSettingsShape,
  withEventRules,
} from "@bmc/models/event";
import { z } from "zod";

import {
  eventProcedure,
  organiserProcedure,
  protectedProcedure,
  publicProcedure,
} from "../index";
import { idSchema } from "../lib/id";
import { findCalendarEmail } from "../services/account.service";
import { linkEventCalendar } from "../services/calendar.service";
import {
  closeEvent,
  createEvent,
  getPublicEvent,
  listEventsForUser,
  openEvent,
  unlinkCalendar,
} from "../services/event.service";
import { getDashboard } from "../services/event-dashboard.service";
import { updateEventWithRepairs } from "../services/meeting-repair.service";
import { deleteEventAndMeetings } from "../services/meeting-status.service";

const updateInput = withEventRules(
  z.object({ eventId: idSchema("evt"), ...eventSettingsShape })
);

const eventIdInput = z.object({ eventId: idSchema("evt") });

export const eventController = {
  list: protectedProcedure.handler(
    async ({ context }) =>
      await listEventsForUser(context.db, context.session.user.id)
  ),
  create: protectedProcedure
    .input(eventSettingsSchema)
    .handler(
      async ({ context, input }) =>
        await createEvent(context.db, context.session.user, input)
    ),
  get: eventProcedure.input(eventIdInput).handler(async ({ context }) => ({
    ...context.event,
    role: context.member.role,
    calendarEmail: await findCalendarEmail(
      context.db,
      context.event.calendarAccountId
    ),
  })),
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
  linkCalendar: organiserProcedure.input(eventIdInput).handler(
    async ({ context }) =>
      await linkEventCalendar(context.db, {
        eventId: context.member.eventId,
        userId: context.session.user.id,
        now: new Date(),
      })
  ),
  unlinkCalendar: organiserProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await unlinkCalendar(context.db, context.member.eventId)
    ),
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
