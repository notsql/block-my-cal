import { describe, expect, it, vi } from "vitest";

import {
  createGoogleSheets,
  SheetAccessError,
} from "../../../src/connectors/google-sheets/client";
import type { MeetingTable } from "../../../src/services/meeting-rows.service";

const ACCOUNT = { id: "acc_01", userId: "usr_01" };
const SHEETS_URL = "https://sheets.googleapis.com/v4/spreadsheets";

const json = (status: number, body: object = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const sheetsWith = (...responses: Response[]) => {
  const fetch = vi.fn<typeof globalThis.fetch>();

  for (const response of responses) {
    fetch.mockResolvedValueOnce(response);
  }

  const getAccessToken = vi.fn(() => Promise.resolve("token-1"));
  const sheets = createGoogleSheets({ fetch, getAccessToken });

  return { sheets, fetch, getAccessToken };
};

const requestOf = (fetch: ReturnType<typeof vi.fn>, call: number) => {
  const [url, init] = fetch.mock.calls[call] as [string, RequestInit];

  return {
    url: new URL(url),
    method: init.method,
    headers: new Headers(init.headers),
    body: init.body ? JSON.parse(String(init.body)) : undefined,
  };
};

const tabs = (...properties: { sheetId: number; title: string }[]) =>
  json(200, { sheets: properties.map((one) => ({ properties: one })) });

const COLUMNS: MeetingTable["columns"] = [
  { name: "Date", type: "date" },
  { name: "Guests", type: "text" },
  { name: "Format", type: "choice", options: ["Online", "In person"] },
];
const COLUMN_PROPERTIES = [
  { columnIndex: 0, columnName: "Date", columnType: "DATE" },
  { columnIndex: 1, columnName: "Guests", columnType: "TEXT" },
  {
    columnIndex: 2,
    columnName: "Format",
    columnType: "DROPDOWN",
    dataValidationRule: {
      condition: {
        type: "ONE_OF_LIST",
        values: [
          { userEnteredValue: "Online" },
          { userEnteredValue: "In person" },
        ],
      },
    },
  },
];
// Header and two meetings: three rows of three columns.
const TABLE: MeetingTable = {
  columns: COLUMNS,
  rows: [
    [46_398, "Gina", "Online"],
    [46_399, "=1+1", "In person"],
  ],
};

const text = (stringValue: string) => ({ userEnteredValue: { stringValue } });
const date = (numberValue: number) => ({
  userEnteredValue: { numberValue },
  userEnteredFormat: {
    numberFormat: { type: "DATE", pattern: "dd/mm/yyyy" },
  },
});
const HEADER_ROW = { values: [text("Date"), text("Guests"), text("Format")] };

const rangeOf = (endRowIndex: number) => ({
  sheetId: 7,
  startRowIndex: 0,
  endRowIndex,
  startColumnIndex: 0,
  endColumnIndex: 3,
});

const ROOMY_GRID = { rowCount: 1000, columnCount: 26 };
// Google leaves out indexes that are zero.
const OUR_TABLE = {
  tableId: "ours",
  range: { sheetId: 7, endRowIndex: 9, endColumnIndex: 3 },
};
const OTHER_TABLE = {
  tableId: "other",
  range: {
    sheetId: 7,
    startRowIndex: 4,
    endRowIndex: 9,
    startColumnIndex: 5,
    endColumnIndex: 8,
  },
};

// The spreadsheet as Google describes it: the meetings tab, after one that is not ours.
const spreadsheet = (tab: object = {}, gridProperties: object = ROOMY_GRID) =>
  json(200, {
    sheets: [
      {
        properties: {
          sheetId: 0,
          gridProperties: { rowCount: 1, columnCount: 1 },
        },
        tables: [
          {
            tableId: "elsewhere",
            range: { sheetId: 0, endRowIndex: 2, endColumnIndex: 3 },
          },
        ],
        basicFilter: { range: { sheetId: 0 } },
        bandedRanges: [{ bandedRangeId: 99 }],
      },
      { properties: { sheetId: 7, gridProperties }, ...tab },
    ],
  });

type Requests = Record<string, unknown>[];

// The requests one write sends for a tab in this state.
const requestsFor = async (
  found: Response,
  table: MeetingTable = TABLE
): Promise<Requests> => {
  const { sheets, fetch } = sheetsWith(found, json(200, { replies: [] }));

  await sheets.write(ACCOUNT, "sheet-1", 7, table);

  return requestOf(fetch, 1).body.requests;
};

const kindsOf = (requests: Requests) =>
  requests.flatMap((request) => Object.keys(request));

describe("createGoogleSheets", () => {
  it("creates a spreadsheet with a Meetings tab whose header row stays in view", async () => {
    const { sheets, fetch, getAccessToken } = sheetsWith(
      json(200, {
        spreadsheetId: "sheet-1",
        sheets: [{ properties: { sheetId: 42, title: "Meetings" } }],
      })
    );

    const created = await sheets.create(ACCOUNT, "Committee interviews");

    expect(created).toEqual({ spreadsheetId: "sheet-1", tabId: 42 });
    expect(getAccessToken).toHaveBeenCalledWith(ACCOUNT);
    const sent = requestOf(fetch, 0);
    expect(sent.method).toBe("POST");
    expect(sent.url.toString()).toBe(SHEETS_URL);
    expect(sent.headers.get("Authorization")).toBe("Bearer token-1");
    expect(sent.body).toEqual({
      properties: { title: "Committee interviews" },
      sheets: [
        {
          properties: {
            title: "Meetings",
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    });
  });

  it("keeps the tab it wrote to before", async () => {
    const { sheets, fetch } = sheetsWith(
      tabs(
        { sheetId: 0, title: "Form responses 1" },
        { sheetId: 7, title: "Renamed" }
      )
    );

    const tabId = await sheets.ensureTab(ACCOUNT, "sheet-1", 7);

    expect(tabId).toBe(7);
    expect(fetch).toHaveBeenCalledOnce();
    const sent = requestOf(fetch, 0);
    expect(sent.method).toBe("GET");
    expect(sent.url.pathname).toBe("/v4/spreadsheets/sheet-1");
    expect(sent.url.searchParams.get("fields")).toBe(
      "sheets.properties(sheetId,title)"
    );
  });

  it("adds a Meetings tab beside the sheet's own tabs, with a name not yet taken", async () => {
    const { sheets, fetch } = sheetsWith(
      tabs(
        { sheetId: 0, title: "Form responses 1" },
        { sheetId: 3, title: "Meetings" }
      ),
      json(200, { replies: [{ addSheet: { properties: { sheetId: 9 } } }] })
    );

    const tabId = await sheets.ensureTab(ACCOUNT, "sheet-1", null);

    expect(tabId).toBe(9);
    const added = requestOf(fetch, 1);
    expect(added.method).toBe("POST");
    expect(added.url.pathname).toBe("/v4/spreadsheets/sheet-1:batchUpdate");
    expect(added.body).toEqual({
      requests: [
        {
          addSheet: {
            properties: {
              title: "Meetings 2",
              gridProperties: { frozenRowCount: 1 },
            },
          },
        },
      ],
    });
  });

  it("adds the tab again when someone deleted it", async () => {
    const { sheets } = sheetsWith(
      tabs({ sheetId: 0, title: "Sheet1" }),
      json(200, { replies: [{ addSheet: { properties: { sheetId: 11 } } }] })
    );

    expect(await sheets.ensureTab(ACCOUNT, "sheet-1", 7)).toBe(11);
  });

  describe("write", () => {
    it("reads the tab, then changes it in a single request", async () => {
      const { sheets, fetch } = sheetsWith(
        spreadsheet(),
        json(200, { replies: [] })
      );

      await sheets.write(ACCOUNT, "sheet-1", 7, TABLE);

      expect(fetch).toHaveBeenCalledTimes(2);
      const read = requestOf(fetch, 0);
      expect(read.method).toBe("GET");
      expect(read.url.pathname).toBe("/v4/spreadsheets/sheet-1");
      expect(read.url.searchParams.get("fields")).toBe(
        "sheets(properties(sheetId,gridProperties(rowCount,columnCount)),tables(tableId,range),basicFilter,bandedRanges(bandedRangeId))"
      );
      const sent = requestOf(fetch, 1);
      expect(sent.method).toBe("POST");
      expect(sent.url.pathname).toBe("/v4/spreadsheets/sheet-1:batchUpdate");
    });

    it("fills a plain tab, with real dates, and makes it a table", async () => {
      expect(await requestsFor(spreadsheet())).toEqual([
        {
          updateCells: {
            range: { sheetId: 7 },
            fields: "userEnteredValue,userEnteredFormat.numberFormat",
            rows: [
              HEADER_ROW,
              { values: [date(46_398), text("Gina"), text("Online")] },
              { values: [date(46_399), text("=1+1"), text("In person")] },
            ],
          },
        },
        {
          addTable: {
            table: {
              name: "Meetings_7",
              range: rangeOf(3),
              columnProperties: COLUMN_PROPERTIES,
            },
          },
        },
      ]);
    });

    it("resizes the table it made before", async () => {
      const requests = await requestsFor(spreadsheet({ tables: [OUR_TABLE] }));

      expect(kindsOf(requests)).toEqual(["updateCells", "updateTable"]);
      expect(requests[1]).toEqual({
        updateTable: {
          table: {
            tableId: "ours",
            range: rangeOf(3),
            columnProperties: COLUMN_PROPERTIES,
          },
          fields: "range,columnProperties",
        },
      });
    });

    it("leaves the filter and banding of a tab that has its table", async () => {
      const requests = await requestsFor(
        spreadsheet({
          tables: [OUR_TABLE],
          basicFilter: { range: { sheetId: 7 } },
          bandedRanges: [{ bandedRangeId: 1 }],
        })
      );

      expect(kindsOf(requests)).toEqual(["updateCells", "updateTable"]);
    });

    it("removes other tables on the tab but keeps its own", async () => {
      const requests = await requestsFor(
        spreadsheet({ tables: [OTHER_TABLE, OUR_TABLE] })
      );

      expect(requests[0]).toEqual({ deleteTable: { tableId: "other" } });
      expect(kindsOf(requests)).toEqual([
        "deleteTable",
        "updateCells",
        "updateTable",
      ]);
    });

    it.each([
      ["row", { startRowIndex: 1 }],
      ["column", { startColumnIndex: 1 }],
    ])(
      "does not take a table off the first %s for its own",
      async (_edge, start) => {
        const requests = await requestsFor(
          spreadsheet({
            tables: [
              { tableId: "near", range: { ...OUR_TABLE.range, ...start } },
            ],
          })
        );

        expect(requests[0]).toEqual({ deleteTable: { tableId: "near" } });
        expect(kindsOf(requests)).toEqual([
          "deleteTable",
          "updateCells",
          "addTable",
        ]);
      }
    );

    it("clears whatever would block a new table, then grows the tab, before writing", async () => {
      const requests = await requestsFor(
        spreadsheet(
          {
            tables: [OTHER_TABLE],
            basicFilter: { range: { sheetId: 7 } },
            bandedRanges: [{ bandedRangeId: 1 }, { bandedRangeId: 2 }],
          },
          { rowCount: 1, columnCount: 2 }
        )
      );

      expect(requests.slice(0, 4)).toEqual([
        { deleteTable: { tableId: "other" } },
        { clearBasicFilter: { sheetId: 7 } },
        { deleteBanding: { bandedRangeId: 1 } },
        { deleteBanding: { bandedRangeId: 2 } },
      ]);
      const grown = requests.slice(4, 6);
      expect(grown).toHaveLength(2);
      expect(grown).toEqual(
        expect.arrayContaining([
          { appendDimension: { sheetId: 7, dimension: "ROWS", length: 2 } },
          { appendDimension: { sheetId: 7, dimension: "COLUMNS", length: 1 } },
        ])
      );
      expect(kindsOf(requests.slice(6))).toEqual(["updateCells", "addTable"]);
    });

    it("does not grow a tab the table exactly fits", async () => {
      const requests = await requestsFor(
        spreadsheet({}, { rowCount: 3, columnCount: 3 })
      );

      expect(kindsOf(requests)).toEqual(["updateCells", "addTable"]);
    });

    it("gives a table with no meetings one blank row, growing the tab for it", async () => {
      const requests = await requestsFor(
        spreadsheet({}, { rowCount: 1, columnCount: 3 }),
        { columns: COLUMNS, rows: [] }
      );

      expect(kindsOf(requests)).toEqual([
        "appendDimension",
        "updateCells",
        "addTable",
      ]);
      expect(requests[0]).toEqual({
        appendDimension: { sheetId: 7, dimension: "ROWS", length: 1 },
      });
      expect(requests[1]).toMatchObject({
        updateCells: { rows: expect.arrayContaining([HEADER_ROW]) },
      });
      expect(requests[2]).toMatchObject({
        addTable: { table: { range: rangeOf(2) } },
      });
    });

    it("fails, for a retry to add the tab again, when the tab is gone", async () => {
      const { sheets, fetch } = sheetsWith(
        json(200, {
          sheets: [{ properties: { sheetId: 0, gridProperties: ROOMY_GRID } }],
        }),
        json(200, { replies: [] })
      );

      const failure = await sheets
        .write(ACCOUNT, "sheet-1", 7, TABLE)
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(SheetAccessError);
      expect(fetch).toHaveBeenCalledOnce();
    });

    it.each([401, 403, 404])(
      "reports an answer of %i to the change itself as lost access",
      async (status) => {
        const { sheets, fetch } = sheetsWith(spreadsheet(), json(status));

        await expect(
          sheets.write(ACCOUNT, "sheet-1", 7, TABLE)
        ).rejects.toBeInstanceOf(SheetAccessError);
        expect(fetch).toHaveBeenCalledTimes(2);
      }
    );

    it("treats an answer of 400 to the change itself as an ordinary failure", async () => {
      const { sheets, fetch } = sheetsWith(spreadsheet(), json(400));

      const failure = await sheets
        .write(ACCOUNT, "sheet-1", 7, TABLE)
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(SheetAccessError);
      expect(fetch).toHaveBeenCalledTimes(2);
    });
  });

  it.each([401, 403, 404])(
    "reports a sheet Google answers %i for as lost access",
    async (status) => {
      const { sheets } = sheetsWith(json(status));

      await expect(
        sheets.ensureTab(ACCOUNT, "sheet-1", 7)
      ).rejects.toBeInstanceOf(SheetAccessError);
    }
  );

  it("reports a refused token refresh as lost access", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const sheets = createGoogleSheets({
      fetch,
      getAccessToken: () => Promise.reject(new Error("invalid_grant")),
    });

    await expect(sheets.create(ACCOUNT, "Interviews")).rejects.toBeInstanceOf(
      SheetAccessError
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([429, 500])(
    "treats an answer of %i as an ordinary failure to retry",
    async (status) => {
      const { sheets } = sheetsWith(json(status));

      const failure = await sheets
        .write(ACCOUNT, "sheet-1", 7, TABLE)
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(SheetAccessError);
    }
  );
});
