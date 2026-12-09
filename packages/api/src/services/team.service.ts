import type { Database } from "@bmc/db";
import { team } from "@bmc/db/schema/team";
import type { TeamView } from "@bmc/models/team";
import { and, eq, inArray } from "drizzle-orm";

import { isUniqueViolation, moduleError } from "../lib/errors";
import { lockEvent } from "./event.service";
import { teamChosenByGuests } from "./guest.service";
import { teamHasMeetings } from "./meeting.service";

const MODULE = "team";

const viewColumns = {
  id: team.id,
  eventId: team.eventId,
  name: team.name,
};

export const listTeams = async (
  db: Database,
  eventId: string
): Promise<TeamView[]> =>
  await db.query.team.findMany({
    where: { eventId },
    columns: { id: true, eventId: true, name: true },
    orderBy: { createdAt: "asc", id: "asc" },
  });

export const findTeam = async (
  db: Database,
  eventId: string,
  teamId: string
): Promise<{ id: string } | undefined> =>
  await db.query.team.findFirst({
    where: { id: teamId, eventId },
    columns: { id: true },
  });

// How many of these team IDs are teams of the event.
export const countEventTeams = async (
  db: Database,
  eventId: string,
  teamIds: string[]
): Promise<number> =>
  await db.$count(
    team,
    and(eq(team.eventId, eventId), inArray(team.id, teamIds))
  );

// Undefined when the event already has a team with that name.
export const insertTeam = async (
  db: Database,
  values: { eventId: string; name: string }
): Promise<TeamView | undefined> => {
  const [row] = await db
    .insert(team)
    .values(values)
    .onConflictDoNothing({ target: [team.eventId, team.name] })
    .returning(viewColumns);

  return row;
};

// Throws a unique violation when the event already has a team with that name.
export const renameTeam = async (
  db: Database,
  change: { eventId: string; name: string; teamId: string }
): Promise<TeamView | undefined> => {
  const [row] = await db
    .update(team)
    .set({ name: change.name })
    .where(and(eq(team.id, change.teamId), eq(team.eventId, change.eventId)))
    .returning(viewColumns);

  return row;
};

export const deleteTeamRow = async (
  db: Database,
  teamId: string
): Promise<void> => {
  await db.delete(team).where(eq(team.id, teamId));
};

const teamNotFound = () => moduleError(MODULE, "NOT_FOUND", "Team not found");

const duplicateName = () =>
  moduleError(
    MODULE,
    "CONFLICT",
    "This event already has a team with that name"
  );

export const createTeam = async (
  db: Database,
  created: { eventId: string; name: string }
): Promise<TeamView> => {
  const row = await insertTeam(db, created);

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
    const row = await renameTeam(db, change);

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
    // The lock stops a guest choosing the team between the check and the delete. The reads are
    // sent behind it on the same connection, so they run once it is held.
    const [, found, chosen, hasMeetings] = await Promise.all([
      lockEvent(tx, removal.eventId),
      findTeam(tx, removal.eventId, removal.teamId),
      teamChosenByGuests(tx, removal.teamId),
      teamHasMeetings(tx, removal.teamId),
    ]);

    if (!found) {
      throw teamNotFound();
    }

    if (chosen) {
      throw moduleError(MODULE, "CONFLICT", "Guests have chosen this team");
    }

    if (hasMeetings) {
      throw moduleError(MODULE, "CONFLICT", "This team has meetings");
    }

    await deleteTeamRow(tx, found.id);
  });
};
