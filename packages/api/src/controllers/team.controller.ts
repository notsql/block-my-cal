import { teamNameSchema } from "@bmc/models/team";
import { z } from "zod";

import { eventProcedure, syncsEventSheet } from "../index";
import { idSchema } from "../lib/id";
import {
  createTeam,
  deleteTeam,
  listTeams,
  updateTeam,
} from "../services/team.service";

const eventIdInput = z.object({ eventId: idSchema("evt") });

const teamInput = z.object({
  eventId: idSchema("evt"),
  teamId: idSchema("team"),
});

export const teamController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await listTeams(context.db, context.member.eventId)
    ),
  create: eventProcedure
    .input(eventIdInput.extend(teamNameSchema.shape))
    .handler(
      async ({ context, input }) =>
        await createTeam(context.db, {
          eventId: context.member.eventId,
          name: input.name,
        })
    ),
  update: eventProcedure
    .use(syncsEventSheet)
    .input(teamInput.extend(teamNameSchema.shape))
    .handler(
      async ({ context, input }) =>
        await updateTeam(context.db, {
          eventId: context.member.eventId,
          teamId: input.teamId,
          name: input.name,
        })
    ),
  delete: eventProcedure
    .use(syncsEventSheet)
    .input(teamInput)
    .handler(async ({ context, input }) => {
      await deleteTeam(context.db, {
        eventId: context.member.eventId,
        teamId: input.teamId,
      });
    }),
};
