import {
  eventSettingsSchema,
  eventSettingsShape,
  withEventRules,
} from "@bmc/models/event";
import { eventVideoSchema } from "@bmc/models/video";
import { z } from "zod";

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
  get: eventProcedure.input(eventIdInput).handler(({ context }) => ({
    ...context.event,
    verifyEmail: requiresVerification(context.event),
    role: context.member.role,
  })),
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
