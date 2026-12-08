import type { Database } from "@bmc/db";
import type { Team } from "@bmc/db/schema/team";
import { team } from "@bmc/db/schema/team";
import { and, eq } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import { lockEvent } from "./event.service";

const MODULE = "team";
const UNIQUE_VIOLATION = "23505";

export type TeamView = Pick<
  Team,
  "id" | "eventId" | "name" | "panelMin" | "panelMax"
>;

export interface TeamSettings {
  name: string;
  panelMax: number;
  panelMin: number;
}

const viewColumns = {
  id: team.id,
  eventId: team.eventId,
  name: team.name,
  panelMin: team.panelMin,
  panelMax: team.panelMax,
};

const teamNotFound = () => moduleError(MODULE, "NOT_FOUND", "Team not found");

const duplicateName = () =>
  moduleError(
    MODULE,
    "CONFLICT",
    "This event already has a team with that name"
  );

// Drizzle wraps the driver's error, so the Postgres code can sit on any cause.
const isUniqueViolation = (error: unknown): boolean => {
  let current = error;

  while (current instanceof Error) {
    if ("code" in current && current.code === UNIQUE_VIOLATION) {
      return true;
    }

    current = current.cause;
  }

  return false;
};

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
      panelMin: true,
      panelMax: true,
    },
    orderBy: { createdAt: "asc", id: "asc" },
  });

export const createTeam = async (
  db: Database,
  created: TeamSettings & { eventId: string }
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

// Raising panelMin will also repair existing meetings once the meeting module exists.
export const updateTeam = async (
  db: Database,
  change: TeamSettings & { eventId: string; teamId: string }
): Promise<TeamView> => {
  const { eventId, teamId, ...settings } = change;

  try {
    const [row] = await db
      .update(team)
      .set(settings)
      .where(and(eq(team.id, teamId), eq(team.eventId, eventId)))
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
