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

const settingsShape = {
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  panelMin: z.number().int().min(1),
  panelMax: z.number().int().min(1),
};

const panelMaxAtLeastMin = (settings: {
  panelMax: number;
  panelMin: number;
}): boolean => settings.panelMax >= settings.panelMin;

const panelRule = {
  message: "panelMax must be at least panelMin",
  path: ["panelMax"],
};

export const teamController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await listTeams(context.db, context.member.eventId)
    ),
  create: eventProcedure
    .input(
      eventIdInput.extend(settingsShape).refine(panelMaxAtLeastMin, panelRule)
    )
    .handler(
      async ({ context, input }) =>
        await createTeam(context.db, {
          eventId: context.member.eventId,
          name: input.name,
          panelMin: input.panelMin,
          panelMax: input.panelMax,
        })
    ),
  update: eventProcedure
    .input(
      teamInput.extend(settingsShape).refine(panelMaxAtLeastMin, panelRule)
    )
    .handler(
      async ({ context, input }) =>
        await updateTeam(context.db, {
          eventId: context.member.eventId,
          teamId: input.teamId,
          name: input.name,
          panelMin: input.panelMin,
          panelMax: input.panelMax,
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
