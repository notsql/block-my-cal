import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import {
  eventSettingsSchema,
  eventSettingsShape,
  withEventRules,
} from "@bmc/models/event";
import type { MemberRole } from "@bmc/models/event-member";
import { eventVideoSchema } from "@bmc/models/video";
import { z } from "zod";

import { linkEventCalendar } from "../connectors/google-calendar/service";
import { linkEventSheet } from "../connectors/google-sheets/service";
import { updateEventVideo } from "../connectors/video/video.service";
import {
  eventProcedure,
  organiserProcedure,
  protectedProcedure,
  publicProcedure,
  syncsEventSheet,
} from "../index";
import { idSchema } from "../lib/id";
import {
  legacyConnectorFields,
  unlinkConnection,
} from "../services/connection.service";
import {
  closeEvent,
  createEvent,
  getPublicEvent,
  listEventsForUser,
  openEvent,
  requiresVerification,
} from "../services/event.service";
import { getDashboard } from "../services/event-dashboard.service";
import { updateEventWithRepairs } from "../services/meeting-repair.service";
import { deleteEventAndMeetings } from "../services/meeting-status.service";

const updateInput = withEventRules(
  z.object({ eventId: idSchema("evt"), ...eventSettingsShape })
);

const eventIdInput = z.object({ eventId: idSchema("evt") });

// The event as its organisers and hosts see it, its links read fresh from its connections.
const eventDetail = async (context: {
  db: Database;
  event: Event;
  member: { role: MemberRole };
}) => ({
  ...context.event,
  verifyEmail: requiresVerification(context.event),
  role: context.member.role,
  ...(await legacyConnectorFields(context.db, context.event.id)),
});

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
  get: eventProcedure
    .input(eventIdInput)
    .handler(async ({ context }) => await eventDetail(context)),
  update: eventProcedure
    .use(syncsEventSheet)
    .input(updateInput)
    .handler(
      async ({ context, input: { eventId: _eventId, ...settings } }) =>
        await updateEventWithRepairs(context.db, {
          eventId: context.member.eventId,
          settings,
          replyToId: context.member.id,
          now: new Date(),
        })
    ),
  // Where online meetings happen, apart from the settings above: it belongs with the
  // connected calendars, which some kinds of call need.
  updateVideo: organiserProcedure
    .use(syncsEventSheet)
    .input(eventIdInput.and(eventVideoSchema))
    .handler(async ({ context, input }) => {
      await updateEventVideo(context.db, {
        eventId: context.member.eventId,
        now: new Date(),
        video: input.video,
        videoUrl: input.videoUrl,
      });
    }),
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
  // The four procedures below are superseded by connection.*; they stay until the web app
  // has moved over, since the two Workers deploy independently.
  linkCalendar: organiserProcedure
    .input(eventIdInput)
    .handler(async ({ context }) => {
      await linkEventCalendar(context.db, {
        eventId: context.member.eventId,
        userId: context.session.user.id,
        now: new Date(),
      });

      return await eventDetail(context);
    }),
  unlinkCalendar: organiserProcedure
    .input(eventIdInput)
    .handler(async ({ context }) => {
      await unlinkConnection(
        context.db,
        context.member.eventId,
        ConnectorKind.GoogleCalendar
      );

      return await eventDetail(context);
    }),
  // With no spreadsheet ID, the first sync creates a sheet in the organiser's Drive.
  linkSheet: organiserProcedure
    .input(eventIdInput.extend({ spreadsheetId: z.string().min(1).optional() }))
    .handler(async ({ context, input }) => {
      await linkEventSheet(context.db, {
        eventId: context.member.eventId,
        userId: context.session.user.id,
        spreadsheetId: input.spreadsheetId,
      });

      return await eventDetail(context);
    }),
  unlinkSheet: organiserProcedure
    .input(eventIdInput)
    .handler(async ({ context }) => {
      await unlinkConnection(
        context.db,
        context.member.eventId,
        ConnectorKind.GoogleSheets
      );

      return await eventDetail(context);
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
