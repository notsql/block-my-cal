import { z } from "zod";

import { GOOGLE_CALENDAR_SCOPE, GOOGLE_SHEETS_SCOPE } from "./auth";

// The services an event can hand its meetings to. Each one needs code behind it, so the
// list lives here rather than in a table.
export const ConnectorKind = {
  GoogleCalendar: "google-calendar",
  GoogleSheets: "google-sheets",
} as const;
export type ConnectorKind = (typeof ConnectorKind)[keyof typeof ConnectorKind];

const calendarSettings = z.object({});

const sheetsSettings = z.object({
  // Null until the first sync creates the sheet, when the organiser did not pick one.
  spreadsheetId: z.string().nullable(),
  // The tab meetings are written to; an ID, so renaming the tab does not lose it.
  tabId: z.number().int().nullable(),
});

export type CalendarSettings = z.infer<typeof calendarSettings>;
export type SheetsSettings = z.infer<typeof sheetsSettings>;

interface ConnectorDefinition {
  // The Google scope a login must have granted to run this connector.
  scope: string;
  // What a connection of this kind keeps, checked on every read and write.
  settings: z.ZodType;
  title: string;
}

export const connectors = {
  [ConnectorKind.GoogleCalendar]: {
    scope: GOOGLE_CALENDAR_SCOPE,
    settings: calendarSettings,
    title: "Google Calendar",
  },
  [ConnectorKind.GoogleSheets]: {
    scope: GOOGLE_SHEETS_SCOPE,
    settings: sheetsSettings,
    title: "Google Sheets",
  },
} as const satisfies Record<ConnectorKind, ConnectorDefinition>;

export type ConnectorSettings = {
  [K in ConnectorKind]: z.infer<(typeof connectors)[K]["settings"]>;
};

// One linked service on an event, as the organiser sees it; its kind says what settings hold.
export type ConnectionView = {
  [K in ConnectorKind]: {
    // The Google address the link runs through, which may differ from the organiser's sign-in.
    accountEmail: string | null;
    // When Google last refused access; null while it works.
    brokenAt: Date | null;
    kind: K;
    settings: ConnectorSettings[K];
  };
}[ConnectorKind];

export const connectorKindSchema = z.enum(ConnectorKind);

// What linking needs beyond the kind. With no spreadsheet ID, the first sync creates a sheet.
export const linkConnectionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal(ConnectorKind.GoogleCalendar) }),
  z.object({
    kind: z.literal(ConnectorKind.GoogleSheets),
    spreadsheetId: z.string().min(1).optional(),
  }),
]);
export type LinkConnection = z.infer<typeof linkConnectionSchema>;
