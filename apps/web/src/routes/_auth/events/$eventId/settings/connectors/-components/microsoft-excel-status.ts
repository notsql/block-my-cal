import type { ConnectorKind } from "@bmc/models/connector";

import type { orpc } from "@/utils/orpc";

import { ConnectorState } from "./connector-row";

type ConnectionList = Awaited<ReturnType<typeof orpc.connection.list.call>>;
export type ExcelConnection = Extract<
  ConnectionList[number],
  { kind: typeof ConnectorKind.MicrosoftExcel }
>;

const NOT_LINKED =
  "Keep this event's meetings in an Excel workbook on OneDrive, updated after every change. Start a new workbook, or add a tab to one you already use.";

// Names the account, since another organiser may have linked theirs.
export const describeWorkbook = (
  linked: ExcelConnection | undefined
): string => {
  if (linked === undefined) {
    return NOT_LINKED;
  }

  const account = linked.accountEmail ?? "the linked Microsoft account";

  if (linked.brokenAt !== null) {
    return `Microsoft stopped accepting ${account}, so its workbook is no longer updated. Connect a workbook again to bring it up to date.`;
  }

  if (linked.settings.webUrl === null) {
    return `Setting up the workbook in ${account}'s OneDrive. It appears here once it is ready.`;
  }

  return `Meetings go on a tab of a workbook in ${account}'s OneDrive, updated after every change. Edits made on that tab are overwritten.`;
};

export const stateOfWorkbook = (
  linked: ExcelConnection | undefined
): ConnectorState => {
  if (linked === undefined) {
    return ConnectorState.NotConnected;
  }

  if (linked.brokenAt !== null) {
    return ConnectorState.Broken;
  }

  if (linked.settings.webUrl === null) {
    return ConnectorState.Pending;
  }

  return ConnectorState.Connected;
};
