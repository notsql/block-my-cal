import type { RouterClient } from "@orpc/server";

import { availabilityBlockController } from "./controllers/availability-block.controller";
import { eventController } from "./controllers/event.controller";
import { eventMemberController } from "./controllers/event-member.controller";
import { guestController } from "./controllers/guest.controller";
import { guestBookingController } from "./controllers/guest-booking.controller";
import { guestSlotController } from "./controllers/guest-slot.controller";
import { meetingController } from "./controllers/meeting.controller";
import { meetingEditController } from "./controllers/meeting-edit.controller";
import { roomController } from "./controllers/room.controller";
import { teamController } from "./controllers/team.controller";
import { protectedProcedure, publicProcedure } from "./index";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => "OK"),
  privateData: protectedProcedure.handler(({ context }) => ({
    message: "This is private",
    user: context.session?.user,
  })),
  event: eventController,
  eventMember: eventMemberController,
  team: teamController,
  room: roomController,
  availabilityBlock: availabilityBlockController,
  guest: guestController,
  guestSlot: guestSlotController,
  guestBooking: guestBookingController,
  meeting: meetingController,
  meetingEdit: meetingEditController,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
