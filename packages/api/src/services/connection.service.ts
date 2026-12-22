import type { Database } from "@bmc/db";
import type { EventConnection } from "@bmc/db/schema/event-connection";
import { eventConnection } from "@bmc/db/schema/event-connection";
import type {
  CalendarSettings,
  ConnectionView,
  ConnectorSettings,
  SheetsSettings,
} from "@bmc/models/connector";
import { ConnectorKind, connectors } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { SQL } from "drizzle-orm";
import { and, eq, exists, isNotNull } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import { findGoogleEmail, findLinkedAccount } from "./account.service";
import { eventNotFound, findEventName } from "./event.service";
import { enqueueCalendarJobs } from "./job.service";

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

// The calendars that put meetings in front of everyone on them, each by its own invite.
const CALENDAR_KINDS = [
  ConnectorKind.GoogleCalendar,
  ConnectorKind.OutlookCalendar,
] as const;
type CalendarKind = (typeof CALENDAR_KINDS)[number];

const UPSERT_JOBS = {
  [ConnectorKind.GoogleCalendar]: JobKind.CalendarUpsert,
  [ConnectorKind.OutlookCalendar]: JobKind.OutlookUpsert,
} as const satisfies Record<CalendarKind, JobKind>;

// True while a linked calendar other than `except` still accepts its link, so its invite
// confirms the meeting and no email is needed.
export const hasWorkingCalendar = async (
  db: Database,
  eventId: string,
  except?: CalendarKind
): Promise<boolean> => {
  const working = await db.query.eventConnection.findFirst({
    where: {
      eventId,
      kind: { in: CALENDAR_KINDS.filter((kind) => kind !== except) },
      brokenAt: { isNull: true },
    },
    columns: { id: true },
  });

  return working !== undefined;
};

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

  if (found.kind === ConnectorKind.OutlookCalendar) {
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

// Keeps one kind of linked calendar in step with these meetings; a no-op while the event has
// none. The check and the insert are one statement, so a caller pays no extra round trip.
export const enqueueConnectionSync = async (
  db: Database,
  kind: CalendarKind,
  request: { eventId: string; meetingIds: string[] }
): Promise<void> => {
  const { eventId, meetingIds } = request;

  if (meetingIds.length === 0) {
    return;
  }

  await enqueueCalendarJobs(db, UPSERT_JOBS[kind], {
    eventId,
    meetingIds,
    when: hasConnection(db, eventId, kind),
  });
};

// Keeps every linked calendar in step with these meetings, each by its own jobs so one
// refusing access holds up none of the others.
export const enqueueCalendarSync = async (
  db: Database,
  eventId: string,
  meetingIds: string[]
): Promise<void> => {
  await Promise.all(
    CALENDAR_KINDS.map((kind) =>
      enqueueConnectionSync(db, kind, { eventId, meetingIds })
    )
  );
};
