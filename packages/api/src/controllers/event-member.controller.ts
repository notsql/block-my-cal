import { MemberRole } from "@bmc/models/event-member";
import { emailSchema } from "@bmc/models/guest";
import { z } from "zod";

import {
  eventProcedure,
  guardsOrganiserRole,
  inviteProcedure,
  limitsInvites,
  organiserProcedure,
  protectedProcedure,
  syncsEventSheet,
} from "../index";
import { idSchema } from "../lib/id";
import {
  acceptInvite,
  inviteMember,
  listMembers,
  resendInvite,
  setMemberRole,
} from "../services/event-member.service";
import {
  removeMemberWithRepairs,
  setMemberTeamsWithRepairs,
} from "../services/meeting-repair.service";

const eventIdInput = z.object({ eventId: idSchema("evt") });

const memberInput = z.object({
  eventId: idSchema("evt"),
  memberId: idSchema("mbr"),
});

export const eventMemberController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await listMembers(context.db, context.member.eventId)
    ),
  invite: eventProcedure
    .input(
      z.object({
        eventId: idSchema("evt"),
        email: emailSchema,
        role: z.enum(MemberRole),
      })
    )
    .use(guardsOrganiserRole)
    .use(limitsInvites)
    .handler(
      async ({ context, input }) =>
        await inviteMember(context.db, {
          callerId: context.member.id,
          eventId: context.member.eventId,
          email: input.email,
          role: input.role,
          inviter: { name: context.session.user.name },
          webUrl: context.webUrl,
        })
    ),
  resendInvite: inviteProcedure.input(memberInput).handler(
    async ({ context, input }) =>
      await resendInvite(context.db, {
        callerId: context.member.id,
        eventId: context.member.eventId,
        memberId: input.memberId,
        inviter: { name: context.session.user.name },
        webUrl: context.webUrl,
      })
  ),
  acceptInvite: protectedProcedure
    .input(z.object({ token: z.string().min(1) }))
    .handler(
      async ({ context, input }) =>
        await acceptInvite(context.db, {
          token: input.token,
          user: context.session.user,
        })
    ),
  setRole: organiserProcedure
    .input(memberInput.extend({ role: z.enum(MemberRole) }))
    .handler(
      async ({ context, input }) =>
        await setMemberRole(context.db, {
          callerId: context.member.id,
          eventId: context.member.eventId,
          memberId: input.memberId,
          role: input.role,
        })
    ),
  setTeams: eventProcedure
    .use(syncsEventSheet)
    .input(
      memberInput.extend({
        teamIds: z.array(idSchema("team")),
        allTeams: z.boolean(),
      })
    )
    .handler(
      async ({ context, input }) =>
        await setMemberTeamsWithRepairs(context.db, {
          eventId: context.member.eventId,
          memberId: input.memberId,
          teamIds: input.teamIds,
          allTeams: input.allTeams,
          replyToId: context.member.id,
          now: new Date(),
        })
    ),
  remove: eventProcedure
    .use(syncsEventSheet)
    .input(memberInput)
    .handler(async ({ context, input }) => {
      await removeMemberWithRepairs(context.db, {
        callerId: context.member.id,
        eventId: context.member.eventId,
        memberId: input.memberId,
        replyToId: context.member.id,
        now: new Date(),
      });
    }),
};
