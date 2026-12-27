import { z } from "zod";

import type { SheetColumn, SheetTable } from "../../lib/sheet-table";
import { cutText } from "../../lib/sheet-table";
import type { ClientConfig, LinkedAccount } from "../shared/access";
import { AccessError, accessTokenFor } from "../shared/access";

// Plain calls to the Sheets REST API, as with the calendar: the googleapis SDK is built for Node.
const SHEETS_URL = "https://sheets.googleapis.com/v4/spreadsheets";
const TAB_TITLE = "Meetings";
const MAX_CELL_LENGTH = 50_000;

export interface SheetsClient {
  create: (
    account: LinkedAccount,
    title: string
  ) => Promise<{ spreadsheetId: string; tabId: number }>;
  // The tab to write to: the one given if it is still there, else a new one. `title` names a
  // new tab, "Meetings" when left out.
  ensureTab: (
    account: LinkedAccount,
    spreadsheetId: string,
    tabId: number | null,
    title?: string
  ) => Promise<number>;
  // `title` starts the name of the tab's table, as with a new tab.
  write: (
    account: LinkedAccount,
    spreadsheetId: string,
    tabId: number,
    table: SheetTable,
    title?: string
  ) => Promise<void>;
}

// Google no longer lets bmc reach the sheet: access was revoked, or the sheet is gone. With
// the drive.file scope a sheet bmc may not open answers 404, the same as a deleted one.
export class SheetAccessError extends AccessError {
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

const LAYOUT_FIELDS =
  "sheets(properties(sheetId,gridProperties(rowCount,columnCount)),tables(tableId,range),basicFilter,bandedRanges(bandedRangeId))";

// Google leaves out empty lists and zero values, and a chart's own tab has no grid.
const layoutSchema = z.object({
  properties: z.object({
    sheetId: z.number().default(0),
    gridProperties: z
      .object({
        rowCount: z.number().default(0),
        columnCount: z.number().default(0),
      })
      .default({ rowCount: 0, columnCount: 0 }),
  }),
  tables: z
    .array(
      z.object({
        tableId: z.string(),
        range: z.object({
          startRowIndex: z.number().default(0),
          startColumnIndex: z.number().default(0),
          endColumnIndex: z.number().default(0),
        }),
      })
    )
    .default([]),
  basicFilter: z.unknown().optional(),
  bandedRanges: z.array(z.object({ bandedRangeId: z.number() })).default([]),
});
const layoutsSchema = z.object({ sheets: z.array(layoutSchema) });

type TabLayout = z.infer<typeof layoutSchema>;

// The header row stays in view as organisers scroll.
const tabProperties = (title: string) => ({
  title,
  gridProperties: { frozenRowCount: 1 },
});

// "Meetings", or "Meetings 2" and so on when the sheet already has a tab of that name.
const freeTitle = (title: string, taken: Set<string>): string => {
  if (!taken.has(title)) {
    return title;
  }

  let suffix = 2;

  while (taken.has(`${title} ${suffix}`)) {
    suffix += 1;
  }

  return `${title} ${suffix}`;
};

// Text goes as a string value, so Sheets never runs a name such as "=1+1". Numbers are dates.
// Nothing is sent for a blank, which empties the cell.
const toCell = (value: number | string) => {
  if (typeof value === "number") {
    return {
      userEnteredValue: { numberValue: value },
      userEnteredFormat: {
        numberFormat: { type: "DATE", pattern: "dd/mm/yyyy" },
      },
    };
  }

  return value === ""
    ? {}
    : { userEnteredValue: { stringValue: cutText(value, MAX_CELL_LENGTH) } };
};

const toRow = (values: (number | string)[]) => ({ values: values.map(toCell) });

const COLUMN_TYPES: Record<SheetColumn["type"], string> = {
  choice: "DROPDOWN",
  date: "DATE",
  text: "TEXT",
};

const toColumnProperties = (column: SheetColumn, columnIndex: number) => {
  const properties = {
    columnIndex,
    columnName: column.name,
    columnType: COLUMN_TYPES[column.type],
  };

  if (column.type !== "choice") {
    return properties;
  }

  return {
    ...properties,
    dataValidationRule: {
      condition: {
        type: "ONE_OF_LIST",
        values: column.options.map((option) => ({ userEnteredValue: option })),
      },
    },
  };
};

// Google refuses a new table over a filter or banding.
const unblockRequests = (tab: TabLayout): object[] => {
  const { sheetId } = tab.properties;
  const banding = tab.bandedRanges.map(({ bandedRangeId }) => ({
    deleteBanding: { bandedRangeId },
  }));

  return tab.basicFilter
    ? [{ clearBasicFilter: { sheetId } }, ...banding]
    : banding;
};

const growRequests = (
  { properties: { gridProperties, sheetId } }: TabLayout,
  size: { columnCount: number; rowCount: number }
): object[] =>
  [
    { dimension: "ROWS", length: size.rowCount - gridProperties.rowCount },
    {
      dimension: "COLUMNS",
      length: size.columnCount - gridProperties.columnCount,
    },
  ]
    .filter(({ length }) => length > 0)
    .map((shortfall) => ({ appendDimension: { sheetId, ...shortfall } }));

const writeRequests = (
  tab: TabLayout,
  { columns, rows }: SheetTable,
  title: string
): object[] => {
  const { sheetId } = tab.properties;
  const ours = tab.tables.find(
    ({ range }) => range.startRowIndex === 0 && range.startColumnIndex === 0
  );
  const others = tab.tables.filter((one) => one !== ours);
  // A table cannot be only a header, so an empty one has a blank row.
  const rowCount = 1 + Math.max(rows.length, 1);
  const shape = {
    range: {
      sheetId,
      startRowIndex: 0,
      endRowIndex: rowCount,
      startColumnIndex: 0,
      endColumnIndex: columns.length,
    },
    columnProperties: columns.map(toColumnProperties),
  };

  const updateCells = {
    updateCells: {
      range: { sheetId },
      fields: "userEnteredValue,userEnteredFormat.numberFormat",
      rows: [columns.map(({ name }) => name), ...rows].map(toRow),
    },
  };
  const setTable = ours
    ? {
        updateTable: {
          table: { tableId: ours.tableId, ...shape },
          fields: "range,columnProperties",
        },
      }
    : {
        // Names are unique in a spreadsheet, which two events can share.
        addTable: { table: { name: `${title}_${sheetId}`, ...shape } },
      };
  // A table losing columns lets go of them before they are emptied, as Google can name a blank
  // header itself.
  const isResized =
    ours !== undefined && ours.range.endColumnIndex !== columns.length;

  return [
    ...others.map(({ tableId }) => ({ deleteTable: { tableId } })),
    ...(ours ? [] : unblockRequests(tab)),
    ...growRequests(tab, { columnCount: columns.length, rowCount }),
    ...(isResized ? [setTable, updateCells] : [updateCells, setTable]),
  ];
};

export const createGoogleSheets = (config: ClientConfig): SheetsClient => {
  const fetch = config.fetch ?? globalThis.fetch;

  const call = async (
    account: LinkedAccount,
    request: { body?: object; method: string; url: URL | string }
  ): Promise<unknown> => {
    const token = await accessTokenFor(config, account, SheetAccessError);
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
    account: LinkedAccount,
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
    tabId,
    title = TAB_TITLE
  ) => {
    const url = new URL(`${SHEETS_URL}/${spreadsheetId}`);
    url.searchParams.set("fields", "sheets.properties(sheetId,title)");
    const found = tabsSchema.parse(await call(account, { method: "GET", url }));
    const properties = found.sheets.map((tab) => tab.properties);

    if (properties.some(({ sheetId }) => sheetId === tabId)) {
      return tabId ?? 0;
    }

    const newTitle = freeTitle(
      title,
      new Set(properties.map((tab) => tab.title))
    );
    const added = addedSchema.parse(
      await batchUpdate(account, spreadsheetId, [
        { addSheet: { properties: tabProperties(newTitle) } },
      ])
    );

    return added.replies[0]?.addSheet.properties.sheetId ?? 0;
  };

  // Everything changes in one request, so there is no moment when the tab stands empty.
  const write: SheetsClient["write"] = async (
    account,
    spreadsheetId,
    tabId,
    table,
    title = TAB_TITLE
  ) => {
    const url = new URL(`${SHEETS_URL}/${spreadsheetId}`);
    url.searchParams.set("fields", LAYOUT_FIELDS);
    const { sheets } = layoutsSchema.parse(
      await call(account, { method: "GET", url })
    );
    const tab = sheets.find(({ properties }) => properties.sheetId === tabId);

    if (!tab) {
      throw new Error("[sheets] The tab is gone");
    }

    await batchUpdate(account, spreadsheetId, writeRequests(tab, table, title));
  };

  return { create, ensureTab, write };
};
