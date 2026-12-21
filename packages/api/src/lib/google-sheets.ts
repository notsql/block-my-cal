import { z } from "zod";

// Plain calls to the Sheets REST API, as with the calendar: the googleapis SDK is built for Node.
const SHEETS_URL = "https://sheets.googleapis.com/v4/spreadsheets";
const TAB_TITLE = "Meetings";

// A linked Better Auth account; its owner is needed to refresh the token.
export interface SheetAccount {
  id: string;
  userId: string;
}

export interface SheetsClient {
  create: (
    account: SheetAccount,
    title: string
  ) => Promise<{ spreadsheetId: string; tabId: number }>;
  // The tab meetings are written to: the one given if it is still there, else a new one.
  ensureTab: (
    account: SheetAccount,
    spreadsheetId: string,
    tabId: number | null
  ) => Promise<number>;
  write: (
    account: SheetAccount,
    spreadsheetId: string,
    tabId: number,
    rows: string[][]
  ) => Promise<void>;
}

// Google no longer lets bmc reach the sheet: access was revoked, or the sheet is gone. With
// the drive.file scope a sheet bmc may not open answers 404, the same as a deleted one.
export class SheetAccessError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(`[sheets] ${message}`, options);
    this.name = "SheetAccessError";
  }
}

const REFUSED_STATUSES = new Set([401, 403, 404]);

const tabSchema = z.object({
  properties: z.object({ sheetId: z.number(), title: z.string() }),
});
const createdSchema = z.object({
  spreadsheetId: z.string(),
  sheets: z.array(tabSchema).min(1),
});
const tabsSchema = z.object({ sheets: z.array(tabSchema) });
const addedSchema = z.object({
  replies: z
    .array(
      z.object({
        addSheet: z.object({ properties: z.object({ sheetId: z.number() }) }),
      })
    )
    .min(1),
});

// The header row stays in view as organisers scroll.
const tabProperties = (title: string) => ({
  title,
  gridProperties: { frozenRowCount: 1 },
});

// "Meetings", or "Meetings 2" and so on when the sheet already has a tab of that name.
const freeTitle = (taken: Set<string>): string => {
  if (!taken.has(TAB_TITLE)) {
    return TAB_TITLE;
  }

  let suffix = 2;

  while (taken.has(`${TAB_TITLE} ${suffix}`)) {
    suffix += 1;
  }

  return `${TAB_TITLE} ${suffix}`;
};

// Strings only, so Sheets never reads a date or a name such as "=1+1" as something else.
const toRow = (values: string[]) => ({
  values: values.map((value) => ({ userEnteredValue: { stringValue: value } })),
});

export const createGoogleSheets = (config: {
  fetch?: typeof globalThis.fetch;
  getAccessToken: (account: SheetAccount) => Promise<string>;
}): SheetsClient => {
  const fetch = config.fetch ?? globalThis.fetch;

  const tokenFor = async (account: SheetAccount): Promise<string> => {
    try {
      return await config.getAccessToken(account);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new SheetAccessError(`Could not refresh access: ${reason}`, {
        cause: error,
      });
    }
  };

  const call = async (
    account: SheetAccount,
    request: { body?: object; method: string; url: URL | string }
  ): Promise<unknown> => {
    const token = await tokenFor(account);
    const response = await fetch(request.url.toString(), {
      method: request.method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: request.body ? JSON.stringify(request.body) : undefined,
    });

    if (REFUSED_STATUSES.has(response.status)) {
      throw new SheetAccessError(
        `Google refused access with ${response.status}`
      );
    }

    if (!response.ok) {
      throw new Error(`[sheets] Google answered ${response.status}`);
    }

    return await response.json();
  };

  const batchUpdate = async (
    account: SheetAccount,
    spreadsheetId: string,
    requests: object[]
  ): Promise<unknown> =>
    await call(account, {
      method: "POST",
      url: `${SHEETS_URL}/${spreadsheetId}:batchUpdate`,
      body: { requests },
    });

  const create: SheetsClient["create"] = async (account, title) => {
    const created = createdSchema.parse(
      await call(account, {
        method: "POST",
        url: SHEETS_URL,
        body: {
          properties: { title },
          sheets: [{ properties: tabProperties(TAB_TITLE) }],
        },
      })
    );
    const [tab] = created.sheets;

    return {
      spreadsheetId: created.spreadsheetId,
      tabId: tab?.properties.sheetId ?? 0,
    };
  };

  const ensureTab: SheetsClient["ensureTab"] = async (
    account,
    spreadsheetId,
    tabId
  ) => {
    const url = new URL(`${SHEETS_URL}/${spreadsheetId}`);
    url.searchParams.set("fields", "sheets.properties(sheetId,title)");
    const found = tabsSchema.parse(await call(account, { method: "GET", url }));
    const properties = found.sheets.map((tab) => tab.properties);

    if (properties.some(({ sheetId }) => sheetId === tabId)) {
      return tabId ?? 0;
    }

    const title = freeTitle(new Set(properties.map((tab) => tab.title)));
    const added = addedSchema.parse(
      await batchUpdate(account, spreadsheetId, [
        { addSheet: { properties: tabProperties(title) } },
      ])
    );

    return added.replies[0]?.addSheet.properties.sheetId ?? 0;
  };

  // Clearing and appending in one request leaves no moment when the tab stands empty, and
  // appending grows the tab past its starting rows when an event has more meetings.
  const write: SheetsClient["write"] = async (
    account,
    spreadsheetId,
    tabId,
    rows
  ) => {
    await batchUpdate(account, spreadsheetId, [
      {
        updateCells: { range: { sheetId: tabId }, fields: "userEnteredValue" },
      },
      {
        appendCells: {
          sheetId: tabId,
          fields: "userEnteredValue",
          rows: rows.map(toRow),
        },
      },
    ]);
  };

  return { create, ensureTab, write };
};
