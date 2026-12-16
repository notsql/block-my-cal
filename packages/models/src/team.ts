import { z } from "zod";

const MAX_TEAM_NAME = 100;

export const teamNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the team a name")
    .max(MAX_TEAM_NAME, `Keep the name under ${MAX_TEAM_NAME} characters`),
});

export interface TeamView {
  eventId: string;
  id: string;
  name: string;
}
