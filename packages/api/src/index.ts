import { MemberRole } from "@bmc/models/event-member";
import { os } from "@orpc/server";
import { z } from "zod";

import type { Context } from "./context";
import { moduleError } from "./lib/errors";
import { idSchema } from "./lib/id";
import { eventNotFound } from "./services/event.service";
import { findActiveMember } from "./services/event-member.service";

export const o = os.$context<Context>();

export const publicProcedure = o;

const requireAuth = o.middleware(async ({ context, next }) => {
  if (!context.session?.user) {
    throw moduleError("auth", "UNAUTHORIZED", "Sign in required");
  }

  return next({
    context: {
      session: context.session,
    },
  });
});

export const protectedProcedure = publicProcedure.use(requireAuth);

const eventInput = z.object({ eventId: idSchema("evt") });

// NOT_FOUND rather than FORBIDDEN, so event IDs cannot be probed.
export const eventProcedure = protectedProcedure.use(
  async ({ context, next }, input: unknown) => {
    const parsed = eventInput.safeParse(input);

    if (!parsed.success) {
      throw moduleError("event", "BAD_REQUEST", "Expected an event ID");
    }

    const member = await findActiveMember(
      context.db,
      parsed.data.eventId,
      context.session.user.id
    );

    if (!member) {
      throw eventNotFound();
    }

    return next({ context: { member } });
  }
);

export const organiserProcedure = eventProcedure.use(({ context, next }) => {
  if (context.member.role !== MemberRole.Organiser) {
    throw moduleError("event", "FORBIDDEN", "Only organisers can do this");
  }

  return next();
});
