import type { ConnectorKind, SheetsSettings } from "@bmc/models/connector";

import type { orpc } from "@/utils/orpc";

import { ConnectorState } from "./connector-row";

type ConnectionList = Awaited<ReturnType<typeof orpc.connection.list.call>>;
type SheetsConnection = Extract<
  ConnectionList[number],
  { kind: typeof ConnectorKind.GoogleSheets }
>;

const NOT_LINKED =
  "Keep this event's meetings on a Google Sheet, updated after every change. Start a new sheet, or add a tab to one you already use.";

// Names the account, since another organiser may have linked theirs.
export const describeSheet = (linked: SheetsConnection | undefined): string => {
  if (linked === undefined) {
    return NOT_LINKED;
  }

  const account = linked.accountEmail ?? "the linked Google account";

  if (linked.brokenAt !== null) {
    return `Google stopped accepting ${account}, so its sheet is no longer updated. Connect a sheet again to bring it up to date.`;
  }

  if (linked.settings.spreadsheetId === null) {
    return `Creating the sheet in ${account}'s Drive. It appears here once it is ready.`;
  }

  return `Meetings go on a tab of a sheet in ${account}'s Drive, updated after every change. Edits made on that tab are overwritten.`;
};

export const stateOfSheet = (
  linked: SheetsConnection | undefined
): ConnectorState => {
  if (linked === undefined) {
    return ConnectorState.NotConnected;
  }

  if (linked.brokenAt !== null) {
    return ConnectorState.Broken;
  }

  if (linked.settings.spreadsheetId === null) {
    return ConnectorState.Pending;
  }

  return ConnectorState.Connected;
};

// Opens the sheet at the tab bmc writes to; null until there is a sheet.
export const sheetUrl = ({
  spreadsheetId,
  tabId,
}: SheetsSettings): string | null => {
  if (spreadsheetId === null) {
    return null;
  }

  const url = new URL(
    `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`
  );

  if (tabId !== null) {
    url.hash = `gid=${tabId}`;
  }

  return url.toString();
};
