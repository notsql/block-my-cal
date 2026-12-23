import type { Database } from "@bmc/db";
import { event } from "@bmc/db/schema/event";
import type { EventConnection } from "@bmc/db/schema/event-connection";
import { eventConnection } from "@bmc/db/schema/event-connection";
import type {
  CalendarSettings,
  ConnectionView,
  ConnectorSettings,
  ExcelSettings,
  SheetsSettings,
} from "@bmc/models/connector";
import { ConnectorKind, connectors } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import { VideoProvider } from "@bmc/models/video";
import type { SQL } from "drizzle-orm";
import { and, eq, exists, isNotNull, not, or } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import { findGoogleEmail, findLinkedAccount } from "./account.service";
import { eventNotFound, findEventName } from "./event.service";
import {
  enqueueCalendarJobs,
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

const findRow = async (
  db: Database,
  eventId: string,
  kind: ConnectorKind
): Promise<EventConnection | undefined> =>
  await db.query.eventConnection.findFirst({ where: { eventId, kind } });

export const findCalendarConnection = async (
  db: Database,
  eventId: string
): Promise<Connection<CalendarSettings> | undefined> => {
  const found = await findRow(db, eventId, ConnectorKind.GoogleCalendar);

  if (!found) {
    return;
  }

  return {
    ...found,
    settings: connectors[ConnectorKind.GoogleCalendar].settings.parse(
      found.settings
    ),
  };
};

export const findSheetsConnection = async (
  db: Database,
  eventId: string
): Promise<Connection<SheetsSettings> | undefined> => {
  const found = await findRow(db, eventId, ConnectorKind.GoogleSheets);

  if (!found) {
    return;
  }

  return {
    ...found,
    settings: connectors[ConnectorKind.GoogleSheets].settings.parse(
      found.settings
    ),
  };
};

export const findExcelConnection = async (
  db: Database,
  eventId: string
): Promise<Connection<ExcelSettings> | undefined> => {
  const found = await findRow(db, eventId, ConnectorKind.MicrosoftExcel);

  if (!found) {
    return;
  }

  return {
    ...found,
    settings: connectors[ConnectorKind.MicrosoftExcel].settings.parse(
      found.settings
    ),
  };
};

export const findOutlookConnection = async (
  db: Database,
  eventId: string
): Promise<Connection<CalendarSettings> | undefined> => {
  const found = await findRow(db, eventId, ConnectorKind.OutlookCalendar);

  if (!found) {
    return;
  }

  return {
    ...found,
    settings: connectors[ConnectorKind.OutlookCalendar].settings.parse(
      found.settings
    ),
  };
};

export type CalendarKind =
  | typeof ConnectorKind.GoogleCalendar
  | typeof ConnectorKind.OutlookCalendar;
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
  where: { kind: { in: CALENDAR_KINDS } },
  columns: { brokenAt: true, kind: true },
  orderBy: { createdAt: "asc", id: "asc" },
} as const;

// Everything the event has linked, first linked first.
export const listConnectionLinks = async (
  db: Database,
  eventId: string
): Promise<ConnectionLink[]> =>
  await db.query.eventConnection.findMany({
    where: { eventId },
    columns: { accountId: true, brokenAt: true, kind: true },
    orderBy: calendarLinksQuery.orderBy,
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

// Each row with the address it runs through, read in one query plus one per row.
const listWithEmails = async (
  db: Database,
  eventId: string
): Promise<{ accountEmail: string | null; found: EventConnection }[]> => {
  const rows = await db.query.eventConnection.findMany({
    where: { eventId },
    orderBy: { kind: "asc" },
  });
  const emails = await Promise.all(
    rows.map(({ accountId }) => findGoogleEmail(db, accountId))
  );

  return rows.map((found, index) => ({
    accountEmail: emails[index] ?? null,
    found,
  }));
};

export const listConnections = async (
  db: Database,
  eventId: string
): Promise<ConnectionView[]> => {
  const linked = await listWithEmails(db, eventId);

  return linked.map(({ accountEmail, found }) => toView(found, accountEmail));
};

// The event's links as flat fields, the shape event.get had before connections, kept until
// the web app reads connection.list instead.
export const legacyConnectorFields = async (db: Database, eventId: string) => {
  const linked = await listWithEmails(db, eventId);
  const calendar = linked.find(
    ({ found }) => found.kind === ConnectorKind.GoogleCalendar
  );
  const sheets = linked.find(
    ({ found }) => found.kind === ConnectorKind.GoogleSheets
  );
  const sheetSettings = sheets
    ? connectors[ConnectorKind.GoogleSheets].settings.parse(
        sheets.found.settings
      )
    : undefined;

  return {
    calendarAccountId: calendar?.found.accountId ?? null,
    calendarBrokenAt: calendar?.found.brokenAt ?? null,
    calendarEmail: calendar?.accountEmail ?? null,
    sheetAccountId: sheets?.found.accountId ?? null,
    sheetBrokenAt: sheets?.found.brokenAt ?? null,
    spreadsheetId: sheetSettings?.spreadsheetId ?? null,
    sheetTabId: sheetSettings?.tabId ?? null,
    sheetEmail: sheets?.accountEmail ?? null,
  };
};

// The address of the login a picked workbook would be linked through.
export const findPickerLogin = async (
  db: Database,
  userId: string
): Promise<string | null> => {
  const definition = connectors[ConnectorKind.MicrosoftExcel];
  const account = await findLinkedAccount(db, userId, definition);

  if (!account) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      `Connect ${definition.title} first`
    );
  }

  return await findGoogleEmail(db, account.id);
};

// Runs through the caller's own login, which must have granted the connector's scope.
// Linking again replaces the event's link of that kind and clears any refusal.
export const linkConnection = async (
  db: Database,
  request: LinkRequest
): Promise<void> => {
  const definition = connectors[request.kind];
  const [account, found] = await Promise.all([
    findLinkedAccount(db, request.userId, definition),
    findEventName(db, request.eventId),
  ]);

  if (!found) {
    throw eventNotFound();
  }

  if (!account) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      `Connect ${definition.title} first`
    );
  }

  const settings = definition.settings.parse(request.settings);

  await db
    .insert(eventConnection)
    .values({
      eventId: request.eventId,
      kind: request.kind,
      accountId: account.id,
      settings,
    })
    .onConflictDoUpdate({
      target: [eventConnection.eventId, eventConnection.kind],
      set: { accountId: account.id, settings, brokenAt: null },
    });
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

// Where the sync put the meetings: the sheet it created, or its tab in a picked one.
export const setSheetsSettings = async (
  db: Database,
  connectionId: string,
  settings: SheetsSettings
): Promise<void> => {
  await db
    .update(eventConnection)
    .set({
      settings: connectors[ConnectorKind.GoogleSheets].settings.parse(settings),
    })
    .where(eq(eventConnection.id, connectionId));
};

// As for a sheet: the workbook the sync created, or its tab in a picked one.
export const setExcelSettings = async (
  db: Database,
  connectionId: string,
  settings: ExcelSettings
): Promise<void> => {
  await db
    .update(eventConnection)
    .set({
      settings:
        connectors[ConnectorKind.MicrosoftExcel].settings.parse(settings),
    })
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
          eq(eventConnection.kind, kind)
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
