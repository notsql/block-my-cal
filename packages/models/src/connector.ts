import { z } from "zod";

import {
  AuthProvider,
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_MEET_SCOPE,
  GOOGLE_SHEETS_SCOPE,
  MICROSOFT_EXCEL_SCOPE,
  MICROSOFT_TEAMS_SCOPE,
  OUTLOOK_CALENDAR_SCOPE,
} from "./auth";

// The services an event can hand its meetings to. Each one needs code behind it, so the
// list lives here rather than in a table.
export const ConnectorKind = {
  GoogleCalendar: "google-calendar",
  GoogleSheets: "google-sheets",
  OutlookCalendar: "outlook-calendar",
  GoogleMeet: "google-meet",
  MicrosoftTeams: "microsoft-teams",
  MicrosoftExcel: "microsoft-excel",
} as const;
export type ConnectorKind = (typeof ConnectorKind)[keyof typeof ConnectorKind];

const calendarSettings = z.object({});
const videoSettings = z.object({});

const sheetsSettings = z.object({
  // Null until the first sync creates the sheet, when the organiser did not pick one.
  spreadsheetId: z.string().nullable(),
  // The tab meetings are written to; an ID, so renaming the tab does not lose it.
  tabId: z.number().int().nullable(),
  // The same for the tab guests' responses are written to. Older links have none stored.
  responsesTabId: z.number().int().nullable().default(null),
});

const excelSettings = z.object({
  // Null until the first sync creates the workbook, when the organiser did not pick one.
  workbookId: z.string().nullable(),
  // The tab meetings are written to; an ID, so renaming the tab does not lose it.
  worksheetId: z.string().nullable(),
  // The same for the tab guests' responses are written to. Older links have none stored.
  responsesWorksheetId: z.string().nullable().default(null),
  // Where the workbook opens in a browser. Microsoft gives it on the first sync.
  webUrl: z.string().nullable(),
});

export type CalendarSettings = z.infer<typeof calendarSettings>;
export type SheetsSettings = z.infer<typeof sheetsSettings>;
export type ExcelSettings = z.infer<typeof excelSettings>;

interface ConnectorDefinition {
  // The login the connector runs through.
  provider: AuthProvider;
  // The scope that login must have granted to run this connector.
  scope: string;
  // What a connection of this kind keeps, checked on every read and write.
  settings: z.ZodType;
  title: string;
}

export const connectors = {
  [ConnectorKind.GoogleCalendar]: {
    provider: AuthProvider.Google,
    scope: GOOGLE_CALENDAR_SCOPE,
    settings: calendarSettings,
    title: "Google Calendar",
  },
  [ConnectorKind.GoogleSheets]: {
    provider: AuthProvider.Google,
    scope: GOOGLE_SHEETS_SCOPE,
    settings: sheetsSettings,
    title: "Google Sheets",
  },
  [ConnectorKind.OutlookCalendar]: {
    provider: AuthProvider.Microsoft,
    scope: OUTLOOK_CALENDAR_SCOPE,
    settings: calendarSettings,
    title: "Outlook Calendar",
  },
  [ConnectorKind.GoogleMeet]: {
    provider: AuthProvider.Google,
    scope: GOOGLE_MEET_SCOPE,
    settings: videoSettings,
    title: "Google Meet",
  },
  [ConnectorKind.MicrosoftTeams]: {
    provider: AuthProvider.Microsoft,
    scope: MICROSOFT_TEAMS_SCOPE,
    settings: videoSettings,
    title: "Microsoft Teams",
  },
  [ConnectorKind.MicrosoftExcel]: {
    provider: AuthProvider.Microsoft,
    scope: MICROSOFT_EXCEL_SCOPE,
    settings: excelSettings,
    title: "Microsoft Excel",
  },
} as const satisfies Record<ConnectorKind, ConnectorDefinition>;

export type ConnectorSettings = {
  [K in ConnectorKind]: z.infer<(typeof connectors)[K]["settings"]>;
};

// One linked service on an event, as the organiser sees it; its kind says what settings hold.
export type ConnectionView = {
  [K in ConnectorKind]: {
    // The address the link runs through, which may differ from the organiser's sign-in.
    accountEmail: string | null;
    // When the service last refused access; null while it works.
    brokenAt: Date | null;
    kind: K;
    settings: ConnectorSettings[K];
  };
}[ConnectorKind];

export const connectorKindSchema = z.enum(ConnectorKind);

// What linking needs beyond the kind. With no spreadsheet or workbook ID, the first sync
// creates one.
export const linkConnectionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal(ConnectorKind.GoogleCalendar) }),
  z.object({ kind: z.literal(ConnectorKind.OutlookCalendar) }),
  z.object({ kind: z.literal(ConnectorKind.GoogleMeet) }),
  z.object({ kind: z.literal(ConnectorKind.MicrosoftTeams) }),
  z.object({
    kind: z.literal(ConnectorKind.GoogleSheets),
    spreadsheetId: z.string().min(1).optional(),
  }),
  z.object({
    kind: z.literal(ConnectorKind.MicrosoftExcel),
    workbookId: z.string().min(1).optional(),
  }),
]);
export type LinkConnection = z.infer<typeof linkConnectionSchema>;
