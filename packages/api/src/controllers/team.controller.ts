import { z } from "zod";

import { eventProcedure } from "../index";
import { idSchema } from "../lib/id";
import {
  createTeam,
  deleteTeam,
  listTeams,
  updateTeam,
} from "../services/team.service";

const MAX_NAME_LENGTH = 100;

const eventIdInput = z.object({ eventId: idSchema("evt") });

const teamInput = z.object({
  eventId: idSchema("evt"),
  teamId: idSchema("team"),
});

const nameShape = { name: z.string().trim().min(1).max(MAX_NAME_LENGTH) };

export const teamController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await listTeams(context.db, context.member.eventId)
    ),
  create: eventProcedure.input(eventIdInput.extend(nameShape)).handler(
    async ({ context, input }) =>
      await createTeam(context.db, {
        eventId: context.member.eventId,
        name: input.name,
      })
  ),
  update: eventProcedure.input(teamInput.extend(nameShape)).handler(
    async ({ context, input }) =>
      await updateTeam(context.db, {
        eventId: context.member.eventId,
        teamId: input.teamId,
        name: input.name,
      })
  ),
  delete: eventProcedure
    .input(teamInput)
    .handler(async ({ context, input }) => {
      await deleteTeam(context.db, {
        eventId: context.member.eventId,
        teamId: input.teamId,
      });
    }),
};
