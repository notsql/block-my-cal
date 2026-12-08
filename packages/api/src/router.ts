import type { RouterClient } from "@orpc/server";

import { eventController } from "./controllers/event.controller";
import { eventMemberController } from "./controllers/event-member.controller";
import { protectedProcedure, publicProcedure } from "./index";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => "OK"),
  privateData: protectedProcedure.handler(({ context }) => ({
    message: "This is private",
    user: context.session?.user,
  })),
  event: eventController,
  eventMember: eventMemberController,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
