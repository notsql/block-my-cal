import type { RouterClient } from "@orpc/server";

import { accountController } from "./controllers/account.controller";
import { availabilityBlockController } from "./controllers/availability-block.controller";
import { connectionController } from "./controllers/connection.controller";
import { eventController } from "./controllers/event.controller";
import { eventMemberController } from "./controllers/event-member.controller";
import { formController } from "./controllers/form.controller";
import { guestController } from "./controllers/guest.controller";
import { guestBookingController } from "./controllers/guest-booking.controller";
import { guestSlotController } from "./controllers/guest-slot.controller";
import { meetingController } from "./controllers/meeting.controller";
import { meetingEditController } from "./controllers/meeting-edit.controller";
import { roomController } from "./controllers/room.controller";
import { teamController } from "./controllers/team.controller";
import { publicProcedure } from "./index";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => "OK"),
  account: accountController,
  event: eventController,
  eventMember: eventMemberController,
  team: teamController,
  room: roomController,
  availabilityBlock: availabilityBlockController,
  form: formController,
  guest: guestController,
  guestSlot: guestSlotController,
  guestBooking: guestBookingController,
  meeting: meetingController,
  meetingEdit: meetingEditController,
  connection: connectionController,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
