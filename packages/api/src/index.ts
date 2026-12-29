import type { Session } from "@bmc/auth";
import type { Owner } from "@bmc/models/availability-block";
import { MemberRole } from "@bmc/models/event-member";
import { os } from "@orpc/server";
import { z } from "zod";

import type { Context } from "./context";
import { moduleError } from "./lib/errors";
import { idSchema } from "./lib/id";
import { enforceLimit } from "./lib/rate-limit";
import { enqueueSheetSync } from "./services/connection.service";
import { eventNotFound } from "./services/event.service";
import { findActiveMember } from "./services/event-member.service";
import {
  findGuestIdentityByToken,
  invalidGuestLink,
} from "./services/guest.service";

export const o = os.$context<Context>();

export const publicProcedure = o;

const requireAuth = o.middleware(({ context, next }) => {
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

    const found = await findActiveMember(
      context.db,
      parsed.data.eventId,
      context.session.user.id
    );

    if (!found) {
      throw eventNotFound();
    }

    const { event, ...member } = found;

    return next({ context: { event, member } });
  }
);

const organisersOnly = () =>
  moduleError("event", "FORBIDDEN", "Only organisers can do this");

export const organiserProcedure = eventProcedure.use(({ context, next }) => {
  if (context.member.role !== MemberRole.Organiser) {
    throw organisersOnly();
  }

  return next();
});

// For procedures that email an address the caller typed in, so an account cannot send spam.
// Used after any check that can refuse the call, so a refused one is not counted.
export const limitsInvites = os
  .$context<Context & { session: Session }>()
  .middleware(async ({ context, next }) => {
    await enforceLimit(
      context.inviteLimits.byUser,
      context.session.user.id,
      "invite"
    );

    return next();
  });

export const inviteProcedure = eventProcedure.use(limitsInvites);

// For procedures whose input gives someone a role: only an organiser can make an organiser.
// Used after the input is declared, so the role is already validated.
export const guardsOrganiserRole = os
  .$context<Context & { member: { role: MemberRole } }>()
  .middleware(({ context, next }, input: { role: MemberRole }) => {
    if (
      input.role === MemberRole.Organiser &&
      context.member.role !== MemberRole.Organiser
    ) {
      throw organisersOnly();
    }

    return next();
  });

// For setting availability: a host's own is the only one they may change.
// Used after the input is declared, so the owner is already validated.
export const guardsOwner = os
  .$context<Context & { member: { id: string; role: MemberRole } }>()
  .middleware(({ context, next }, input: { owner: Owner }) => {
    const { member } = context;
    const isOwn =
      "memberId" in input.owner && input.owner.memberId === member.id;

    if (member.role !== MemberRole.Organiser && !isOwn) {
      throw organisersOnly();
    }

    return next();
  });

const guestInput = z.object({ token: z.string().min(1) });

// A guest has no account: the token from their email link is their identity.
export const guestProcedure = publicProcedure.use(
  async ({ context, next }, input: unknown) => {
    const parsed = guestInput.safeParse(input);

    if (!parsed.success) {
      throw invalidGuestLink();
    }

    const guest = await findGuestIdentityByToken(context.db, parsed.data.token);

    if (!guest) {
      throw invalidGuestLink();
    }

    return next({ context: { guest } });
  }
);

// For procedures that can change what the event's meetings or responses look like on its
// sheet: once the change has succeeded, a sync is queued. Reads never use these.
export const syncsEventSheet = os
  .$context<Context & { event: { id: string } }>()
  .middleware(async ({ context, next }) => {
    const result = await next();
    await enqueueSheetSync(context.db, context.event.id);

    return result;
  });

export const syncsGuestSheet = os
  .$context<Context & { guest: { eventId: string } }>()
  .middleware(async ({ context, next }) => {
    const result = await next();
    await enqueueSheetSync(context.db, context.guest.eventId);

    return result;
  });
