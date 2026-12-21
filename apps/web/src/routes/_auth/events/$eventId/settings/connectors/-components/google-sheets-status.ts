import type { EventDetail } from "../../../-components/event-detail";

const NOT_LINKED =
  "Keep this event's meetings on a Google Sheet, updated after every change. Start a new sheet, or add a tab to one you already use.";

// Names the account, since another organiser may have linked theirs.
export const describeSheet = (event: EventDetail): string => {
  if (event.sheetAccountId === null) {
    return NOT_LINKED;
  }

  const account = event.sheetEmail ?? "the linked Google account";

  if (event.sheetBrokenAt !== null) {
    return `Google stopped accepting ${account}, so its sheet is no longer updated. Connect a sheet again to bring it up to date.`;
  }

  if (event.spreadsheetId === null) {
    return `Creating the sheet in ${account}'s Drive. It appears here once it is ready.`;
  }

  return `Meetings go on a tab of a sheet in ${account}'s Drive, updated after every change. Edits made on that tab are overwritten.`;
};

// Opens the sheet at the tab bmc writes to.
export const sheetUrl = (
  spreadsheetId: string,
  tabId: number | null
): string => {
  const url = new URL(
    `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`
  );

  if (tabId !== null) {
    url.hash = `gid=${tabId}`;
  }

  return url.toString();
};
