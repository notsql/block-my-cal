import type { Database } from "@bmc/db";
import { account } from "@bmc/db/schema/auth";
import { event } from "@bmc/db/schema/event";
import type { EventConnection } from "@bmc/db/schema/event-connection";
import { eventConnection } from "@bmc/db/schema/event-connection";
import { eventMember } from "@bmc/db/schema/event-member";
import type { ConnectionView, ConnectorSettings } from "@bmc/models/connector";
import { ConnectorKind, connectors } from "@bmc/models/connector";
import { MemberRole, MemberStatus } from "@bmc/models/event-member";
import { JobKind } from "@bmc/models/job";
import { VideoProvider } from "@bmc/models/video";
import type { AnyColumn, SQL } from "drizzle-orm";
import { and, eq, exists, inArray, isNotNull, not, or, sql } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import { findAccountEmail, findLinkedAccount } from "./account.service";
import { eventNotFound, findEventName } from "./event.service";
import {
  enqueueCalendarJobs,
  enqueueSheetJob,
  enqueueVideoJobs,
  hasWaitingSync,
} from "./job.service";

// The services each event hands its meetings to, one row per kind. What each kind is lives
// in the registry in @bmc/models/connector; what it does lives in its own service.

const MODULE = "connection";

export type Connection<TSettings> = Omit<EventConnection, "settings"> & {
  settings: TSettings;
};

type LinkRequest = {
  [K in ConnectorKind]: {
    eventId: string;
    kind: K;
    settings: ConnectorSettings[K];
    userId: string;
  };
}[ConnectorKind];

// True for a connection whose login belongs to a current organiser of its event. Any other,
// left by somebody who has since stopped being one, counts as not connected. Raw SQL, as it
// also filters connections nested in a relational query, where the event is not known.
const runsThroughOrganiser = (t: {
  accountId: AnyColumn;
  eventId: AnyColumn;
}): SQL =>
  sql`exists (
    select 1 from ${account}
    inner join ${eventMember} on ${eventMember.userId} = ${account.userId}
    where ${account.id} = ${t.accountId}
      and ${eventMember.eventId} = ${t.eventId}
      and ${eventMember.role} = ${MemberRole.Organiser}
      and ${eventMember.status} = ${MemberStatus.Active}
  )`;

export const findConnectionRow = async (
  db: Database,
  eventId: string,
  kind: ConnectorKind
): Promise<EventConnection | undefined> =>
  await db.query.eventConnection.findFirst({
    where: { eventId, kind, RAW: runsThroughOrganiser },
  });

export type CalendarKind =
  typeof ConnectorKind.GoogleCalendar | typeof ConnectorKind.OutlookCalendar;
const CALENDAR_KINDS: CalendarKind[] = [
  ConnectorKind.GoogleCalendar,
  ConnectorKind.OutlookCalendar,
];

const UPSERT_JOBS = {
  [ConnectorKind.GoogleCalendar]: JobKind.CalendarUpsert,
  [ConnectorKind.OutlookCalendar]: JobKind.OutlookUpsert,
} as const satisfies Record<CalendarKind, JobKind>;

export type ConnectionLink = Pick<
  EventConnection,
  "accountId" | "brokenAt" | "kind"
>;

// The event's calendars, for a relational query's `where` and `orderBy`: the one linked first
// leads, and it alone invites people. Relinking keeps its place, so invites never move.
export const calendarLinksQuery = {
  where: { kind: { in: CALENDAR_KINDS }, RAW: runsThroughOrganiser },
  columns: { brokenAt: true, kind: true },
  orderBy: { createdAt: "asc", id: "asc" },
} as const;

// Everything the event has linked, first linked first.
export const listConnectionLinks = async (
  db: Database,
  eventId: string
): Promise<ConnectionLink[]> =>
  await db.query.eventConnection.findMany({
    where: { eventId, RAW: runsThroughOrganiser },
    columns: { accountId: true, brokenAt: true, kind: true },
    orderBy: calendarLinksQuery.orderBy,
  });

// Those left by former organisers too, for taking a deleted event off the calendars it is on.
export const listLinkedAccounts = async (
  db: Database,
  eventId: string
): Promise<Pick<ConnectionLink, "accountId" | "kind">[]> =>
  await db.query.eventConnection.findMany({
    where: { eventId },
    columns: { accountId: true, kind: true },
  });

// The first of these is the one that invites people.
export const calendarsOf = (links: ConnectionLink[]): ConnectionLink[] =>
  links.filter(({ kind }) => CALENDAR_KINDS.some((one) => one === kind));

const toView = (
  found: EventConnection,
  accountEmail: string | null
): ConnectionView => {
  const shared = { accountEmail, brokenAt: found.brokenAt };

  if (found.kind === ConnectorKind.GoogleSheets) {
    return {
      ...shared,
      kind: found.kind,
      settings: connectors[found.kind].settings.parse(found.settings),
    };
  }

  if (found.kind === ConnectorKind.MicrosoftExcel) {
    return {
      ...shared,
      kind: found.kind,
      settings: connectors[found.kind].settings.parse(found.settings),
    };
  }

  return {
    ...shared,
    kind: found.kind,
    settings: connectors[found.kind].settings.parse(found.settings),
  };
};

// Each link with the address it runs through, read in one query plus one per link.
export const listConnections = async (
  db: Database,
  eventId: string
): Promise<ConnectionView[]> => {
  const rows = await db.query.eventConnection.findMany({
    where: { eventId, RAW: runsThroughOrganiser },
    orderBy: { kind: "asc" },
  });

  return await Promise.all(
    rows.map(async (found) =>
      toView(found, await findAccountEmail(db, found.accountId))
    )
  );
};

// Runs through the caller's own login, which must have granted the connector's scope.
// Linking again replaces the event's link of that kind and clears any refusal.
// One left by a former organiser goes first, so that this one is new and takes no earlier
// place among the calendars.
export const linkConnection = async (
  db: Database,
  request: LinkRequest
): Promise<void> => {
  const definition = connectors[request.kind];
  const [login, found] = await Promise.all([
    findLinkedAccount(db, request.userId, definition),
    findEventName(db, request.eventId),
  ]);

  if (!found) {
    throw eventNotFound();
  }

  if (!login) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      `Connect ${definition.title} first`
    );
  }

  const settings = definition.settings.parse(request.settings);

  // Sent together: the insert runs after the delete on the same connection.
  await Promise.all([
    db
      .delete(eventConnection)
      .where(
        and(
          eq(eventConnection.eventId, request.eventId),
          eq(eventConnection.kind, request.kind),
          not(runsThroughOrganiser(eventConnection))
        )
      ),
    db
      .insert(eventConnection)
      .values({
        eventId: request.eventId,
        kind: request.kind,
        accountId: login.id,
        settings,
      })
      .onConflictDoUpdate({
        target: [eventConnection.eventId, eventConnection.kind],
        set: { accountId: login.id, settings, brokenAt: null },
      }),
  ]);
};

// The service keeps what was already written to it; bmc just stops writing.
export const unlinkConnection = async (
  db: Database,
  eventId: string,
  kind: ConnectorKind
): Promise<void> => {
  await db
    .delete(eventConnection)
    .where(
      and(eq(eventConnection.eventId, eventId), eq(eventConnection.kind, kind))
    );
};

// Everything the event has linked through any of this person's logins, for when they stop
// being an organiser of it. The logins themselves stay.
export const unlinkUserConnections = async (
  db: Database,
  eventId: string,
  userId: string
): Promise<void> => {
  await db
    .delete(eventConnection)
    .where(
      and(
        eq(eventConnection.eventId, eventId),
        inArray(
          eventConnection.accountId,
          db
            .select({ id: account.id })
            .from(account)
            .where(eq(account.userId, userId))
        )
      )
    );
};

// For a refusal that is the login's, not one event's: marks every link of this kind on the
// account, or clears the mark with null.
export const setAccountBroken = async (
  db: Database,
  kind: ConnectorKind,
  accountId: string,
  brokenAt: Date | null
): Promise<void> => {
  const marked =
    brokenAt === null ? isNotNull(eventConnection.brokenAt) : undefined;

  await db
    .update(eventConnection)
    .set({ brokenAt })
    .where(
      and(
        eq(eventConnection.kind, kind),
        eq(eventConnection.accountId, accountId),
        marked
      )
    );
};

export const setConnectionBroken = async (
  db: Database,
  connectionId: string,
  brokenAt: Date | null
): Promise<void> => {
  await db
    .update(eventConnection)
    .set({ brokenAt })
    .where(eq(eventConnection.id, connectionId));
};

export const setConnectionSettings = async (
  db: Database,
  connectionId: string,
  settings: ConnectorSettings[ConnectorKind]
): Promise<void> => {
  await db
    .update(eventConnection)
    .set({ settings })
    .where(eq(eventConnection.id, connectionId));
};

// True while the event has a link of this kind, for a write that should happen only then.
export const hasConnection = (
  db: Database,
  eventId: string,
  kind: ConnectorKind
): SQL =>
  exists(
    db
      .select({ id: eventConnection.id })
      .from(eventConnection)
      .where(
        and(
          eq(eventConnection.eventId, eventId),
          eq(eventConnection.kind, kind),
          runsThroughOrganiser(eventConnection)
        )
      )
  );

// True while the service that makes the event's kind of call is linked.
const hasVideoConnection = (db: Database, eventId: string): SQL =>
  exists(
    db
      .select({ id: eventConnection.id })
      .from(eventConnection)
      .innerJoin(event, eq(event.id, eventConnection.eventId))
      .where(
        and(
          eq(eventConnection.eventId, eventId),
          runsThroughOrganiser(eventConnection),
          or(
            and(
              eq(eventConnection.kind, ConnectorKind.GoogleMeet),
              eq(event.video, VideoProvider.GoogleMeet)
            ),
            and(
              eq(eventConnection.kind, ConnectorKind.MicrosoftTeams),
              eq(event.video, VideoProvider.MicrosoftTeams)
            )
          )
        )
      )
  );

// Lets every linked calendar go ahead once the meeting's call is made or given up on. One
// already waiting its turn finds the link, or the service broken; it cannot tell that the
// service has run out of tries, so `force` queues it regardless.
export const releaseCalendars = async (
  db: Database,
  request: {
    eventId: string;
    force?: boolean;
    kinds?: CalendarKind[];
    meetingId: string;
  }
): Promise<void> => {
  const { eventId, force = false, kinds = CALENDAR_KINDS, meetingId } = request;

  await Promise.all(
    kinds.map((kind) => {
      const linked = hasConnection(db, eventId, kind);
      const waiting = hasWaitingSync(db, UPSERT_JOBS[kind], meetingId);

      return enqueueCalendarJobs(db, UPSERT_JOBS[kind], {
        alone: true,
        eventId,
        meetingIds: [meetingId],
        when: force ? linked : (and(linked, not(waiting)) ?? linked),
      });
    })
  );
};

// Keeps the event's linked calendars in step with these meetings, or only those of `kinds`,
// and has any call they lack made. Each has its own jobs, so one refusing access holds up none
// of the others, and each check and insert are one statement, so none costs a round trip.
export const enqueueCalendarSync = async (
  db: Database,
  eventId: string,
  meetingIds: string[],
  kinds: CalendarKind[] = CALENDAR_KINDS
): Promise<void> => {
  if (meetingIds.length === 0) {
    return;
  }

  await Promise.all([
    enqueueVideoJobs(db, {
      eventId,
      meetingIds,
      when: hasVideoConnection(db, eventId),
    }),
    ...kinds.map((kind) =>
      enqueueCalendarJobs(db, UPSERT_JOBS[kind], {
        eventId,
        meetingIds,
        when: hasConnection(db, eventId, kind),
      })
    ),
  ]);
};

// Called after each change to the event's meetings or responses; a no-op while it has neither a sheet nor
// an Excel workbook. For each, one statement checks the link, checks for a sync already
// waiting, and queues.
export const enqueueSheetSync = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await Promise.all([
    enqueueSheetJob(
      db,
      JobKind.SheetSync,
      eventId,
      hasConnection(db, eventId, ConnectorKind.GoogleSheets)
    ),
    enqueueSheetJob(
      db,
      JobKind.ExcelSync,
      eventId,
      hasConnection(db, eventId, ConnectorKind.MicrosoftExcel)
    ),
  ]);
};
