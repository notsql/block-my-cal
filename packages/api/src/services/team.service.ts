import type { Database } from "@bmc/db";
import type { Team } from "@bmc/db/schema/team";
import { team } from "@bmc/db/schema/team";
import { and, eq } from "drizzle-orm";

import { isUniqueViolation, moduleError } from "../lib/errors";
import { lockEvent } from "./event.service";

const MODULE = "team";

export type TeamView = Pick<Team, "id" | "eventId" | "name">;

const viewColumns = {
  id: team.id,
  eventId: team.eventId,
  name: team.name,
};

const teamNotFound = () => moduleError(MODULE, "NOT_FOUND", "Team not found");

const duplicateName = () =>
  moduleError(
    MODULE,
    "CONFLICT",
    "This event already has a team with that name"
  );

export const listTeams = async (
  db: Database,
  eventId: string
): Promise<TeamView[]> =>
  await db.query.team.findMany({
    where: { eventId },
    columns: {
      id: true,
      eventId: true,
      name: true,
    },
    orderBy: { createdAt: "asc", id: "asc" },
  });

export const createTeam = async (
  db: Database,
  created: { eventId: string; name: string }
): Promise<TeamView> => {
  const [row] = await db
    .insert(team)
    .values(created)
    .onConflictDoNothing({ target: [team.eventId, team.name] })
    .returning(viewColumns);

  if (!row) {
    throw duplicateName();
  }

  return row;
};

export const updateTeam = async (
  db: Database,
  change: { eventId: string; name: string; teamId: string }
): Promise<TeamView> => {
  try {
    const [row] = await db
      .update(team)
      .set({ name: change.name })
      .where(and(eq(team.id, change.teamId), eq(team.eventId, change.eventId)))
      .returning(viewColumns);

    if (!row) {
      throw teamNotFound();
    }

    return row;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw duplicateName();
    }

    throw error;
  }
};

export const deleteTeam = async (
  db: Database,
  removal: { eventId: string; teamId: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    // The lock stops a guest choosing the team between the check and the delete.
    await lockEvent(tx, removal.eventId);

    const found = await tx.query.team.findFirst({
      where: { id: removal.teamId, eventId: removal.eventId },
      columns: { id: true },
    });

    if (!found) {
      throw teamNotFound();
    }

    const chosen = await tx.query.guestTeam.findFirst({
      where: { teamId: found.id },
      columns: { guestId: true },
    });

    if (chosen) {
      throw moduleError(MODULE, "CONFLICT", "Guests have chosen this team");
    }

    const scheduled = await tx.query.meetingTeam.findFirst({
      where: { teamId: found.id },
      columns: { meetingId: true },
    });

    if (scheduled) {
      throw moduleError(MODULE, "CONFLICT", "This team has meetings");
    }

    await tx.delete(team).where(eq(team.id, found.id));
  });
};
