import type { Database } from "@bmc/db";
import type { LinkConnection } from "@bmc/models/connector";
import { ConnectorKind } from "@bmc/models/connector";

import { linkEventCalendar } from "../services/calendar.service";
import { linkEventWorkbook } from "../services/excel.service";
import { linkEventOutlook } from "../services/outlook.service";
import { linkEventSheet } from "../services/sheet.service";
import { linkEventVideo } from "../services/video.service";

// What each connector does on the server, beside what it is in @bmc/models/connector.
// Unlinking is the same for every kind, so only linking is here.

interface LinkRequest {
  eventId: string;
  input: LinkConnection;
  now: Date;
  userId: string;
}

interface ConnectorService {
  link: (db: Database, request: LinkRequest) => Promise<void>;
}

export const connectorServices = {
  [ConnectorKind.GoogleCalendar]: {
    link: async (db, { eventId, now, userId }) =>
      await linkEventCalendar(db, { eventId, now, userId }),
  },
  [ConnectorKind.GoogleSheets]: {
    link: async (db, { eventId, input, userId }) =>
      await linkEventSheet(db, {
        eventId,
        userId,
        spreadsheetId:
          input.kind === ConnectorKind.GoogleSheets
            ? input.spreadsheetId
            : undefined,
      }),
  },
  [ConnectorKind.OutlookCalendar]: {
    link: async (db, { eventId, now, userId }) =>
      await linkEventOutlook(db, { eventId, now, userId }),
  },
  [ConnectorKind.GoogleMeet]: {
    link: async (db, { eventId, now, userId }) =>
      await linkEventVideo(db, {
        eventId,
        kind: ConnectorKind.GoogleMeet,
        now,
        userId,
      }),
  },
  [ConnectorKind.MicrosoftTeams]: {
    link: async (db, { eventId, now, userId }) =>
      await linkEventVideo(db, {
        eventId,
        kind: ConnectorKind.MicrosoftTeams,
        now,
        userId,
      }),
  },
  [ConnectorKind.MicrosoftExcel]: {
    link: async (db, { eventId, input, userId }) =>
      await linkEventWorkbook(db, {
        eventId,
        userId,
        workbookId:
          input.kind === ConnectorKind.MicrosoftExcel
            ? input.workbookId
            : undefined,
      }),
  },
} satisfies Record<ConnectorKind, ConnectorService>;
