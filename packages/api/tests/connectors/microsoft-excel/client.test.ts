import { describe, expect, it, vi } from "vitest";

import {
  createMicrosoftExcel,
  WorkbookAccessError,
} from "../../../src/connectors/microsoft-excel/client";
import type { MeetingTable } from "../../../src/services/meeting-rows.service";

const ACCOUNT = { id: "acc_01", userId: "usr_01" };
const DRIVE_PATH = "/v1.0/me/drive";
const WORKBOOK_PATH = `${DRIVE_PATH}/items/book-1/workbook`;
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];

const json = (status: number, body: object = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const excelWith = (...responses: Response[]) => {
  const fetch = vi.fn<typeof globalThis.fetch>();

  for (const response of responses) {
    fetch.mockResolvedValueOnce(response);
  }

  const getAccessToken = vi.fn(() => Promise.resolve("token-1"));
  const excel = createMicrosoftExcel({ fetch, getAccessToken });

  return { excel, fetch, getAccessToken };
};

const requestOf = (fetch: ReturnType<typeof vi.fn>, call: number) => {
  const [url, init] = fetch.mock.calls[call] as [string, RequestInit];

  return {
    url: new URL(url),
    path: decodeURIComponent(new URL(url).pathname),
    method: init.method,
    headers: new Headers(init.headers),
    body: init.body,
    json: () => JSON.parse(String(init.body)),
  };
};

const tabs = (...value: { id: string; name: string }[]) => json(200, { value });

const TAB_PATH = `${WORKBOOK_PATH}/worksheets/{7}`;

const COLUMNS: MeetingTable["columns"] = [
  { name: "Date", type: "date" },
  { name: "Guests", type: "text" },
  { name: "Format", type: "choice", options: ["Online", "In person"] },
];
// Header and two meetings: A1:C3.
const TABLE: MeetingTable = {
  columns: COLUMNS,
  rows: [
    [46_398, "Gina", "Online"],
    [46_399, "Hugo", "In person"],
  ],
};

interface ExcelTable {
  columnCount: number;
  columnIndex: number;
  id: string;
  rowCount: number;
  rowIndex: number;
}

// A table made by an earlier sync, this many rows long with its header.
const ourTable = (rowCount: number): ExcelTable => ({
  id: "{T1}",
  rowIndex: 0,
  columnIndex: 0,
  rowCount,
  columnCount: 3,
});

const TABLE_RANGE = /\/tables\/(?<id>[^/]+)\/range$/u;
const NO_BODY = /\/(?:clear|clearFilters|delete)$/u;

// A worksheet that answers each call by its path. `calls` names them in order, relative to the
// tab, and `refuse` answers one of them with a failure.
const worksheetWith = (state: {
  refuse?: { call: string; status: number };
  tables?: ExcelTable[];
  usedRows?: number;
}) => {
  const tables = state.tables ?? [];
  const sent: { body: unknown; call: string; url: URL }[] = [];

  const answer = (call: string, path: string): Response => {
    if (call === state.refuse?.call) {
      return json(state.refuse.status);
    }

    if (call === "GET /tables") {
      return json(200, { value: tables.map(({ id }) => ({ id })) });
    }

    const tableId = path.match(TABLE_RANGE)?.groups?.id;

    if (tableId) {
      const { id: _id, ...range } =
        tables.find(({ id }) => id === decodeURIComponent(tableId)) ??
        ourTable(0);

      return json(200, range);
    }

    if (call.startsWith("GET /usedRange")) {
      return json(200, { rowIndex: 0, rowCount: state.usedRows ?? 0 });
    }

    if (NO_BODY.test(path)) {
      return new Response(null, { status: 204 });
    }

    return json(200);
  };

  const fetch = vi.fn<typeof globalThis.fetch>((input, init) => {
    const url = new URL(String(input));
    const path = decodeURIComponent(url.pathname).replace(TAB_PATH, "");
    const call = `${init?.method} ${path}`;
    sent.push({
      call,
      url,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });

    return Promise.resolve(answer(call, url.pathname));
  });
  const excel = createMicrosoftExcel({
    fetch,
    getAccessToken: () => Promise.resolve("token-1"),
  });

  return {
    calls: () => sent.map(({ call }) => call),
    sentTo: (call: string) => sent.find((one) => one.call === call),
    write: async (table: MeetingTable = TABLE) =>
      await excel.write(ACCOUNT, "book-1", "{7}", table),
  };
};

const USED_RANGE = "GET /usedRange(valuesOnly=true)";

const created = () =>
  json(201, { id: "book-1", webUrl: "https://contoso.test/book-1" });

describe("createMicrosoftExcel", () => {
  describe("create", () => {
    it("uploads a real workbook named after the event, never over another file", async () => {
      const { excel, fetch, getAccessToken } = excelWith(created());

      const made = await excel.create(ACCOUNT, "Committee interviews");

      expect(made).toEqual({
        workbookId: "book-1",
        worksheetId: "Meetings",
        webUrl: "https://contoso.test/book-1",
      });
      expect(getAccessToken).toHaveBeenCalledWith(ACCOUNT);
      const sent = requestOf(fetch, 0);
      expect(sent.method).toBe("PUT");
      expect(sent.path).toBe(
        `${DRIVE_PATH}/root:/Committee interviews.xlsx:/content`
      );
      expect(
        sent.url.searchParams.get("@microsoft.graph.conflictBehavior")
      ).toBe("rename");
      expect(sent.headers.get("Authorization")).toBe("Bearer token-1");
      expect([...(sent.body as Uint8Array).slice(0, 4)]).toEqual(ZIP_SIGNATURE);
    });

    it.each([
      ['Tech/Ops: "round" 1?', "Tech Ops round 1.xlsx"],
      ["???", "Meetings.xlsx"],
      ["Round 1.", "Round 1.xlsx"],
    ])("turns %s into a name OneDrive takes", async (name, file) => {
      const { excel, fetch } = excelWith(created());

      await excel.create(ACCOUNT, name);

      expect(requestOf(fetch, 0).path).toBe(
        `${DRIVE_PATH}/root:/${file}:/content`
      );
    });
  });

  describe("findUrl", () => {
    it("asks where the workbook opens", async () => {
      const { excel, fetch } = excelWith(created());

      expect(await excel.findUrl(ACCOUNT, "book/1")).toBe(
        "https://contoso.test/book-1"
      );
      expect(requestOf(fetch, 0).url.pathname).toBe(
        `${DRIVE_PATH}/items/book%2F1`
      );
    });
  });

  describe("ensureTab", () => {
    it("keeps the tab it wrote to before, even renamed", async () => {
      const { excel, fetch } = excelWith(
        tabs({ id: "{1}", name: "Sheet1" }, { id: "{7}", name: "Renamed" })
      );

      expect(await excel.ensureTab(ACCOUNT, "book-1", "{7}")).toBe("{7}");
      expect(fetch).toHaveBeenCalledOnce();
      expect(requestOf(fetch, 0).path).toBe(`${WORKBOOK_PATH}/worksheets`);
    });

    it("finds the ID of a new workbook's tab, known only by name", async () => {
      const { excel, fetch } = excelWith(tabs({ id: "{1}", name: "Meetings" }));

      expect(await excel.ensureTab(ACCOUNT, "book-1", "Meetings")).toBe("{1}");
      expect(fetch).toHaveBeenCalledOnce();
    });

    it("adds a tab beside the workbook's own, with a name not taken in any case", async () => {
      const { excel, fetch } = excelWith(
        tabs({ id: "{1}", name: "Sheet1" }, { id: "{2}", name: "MEETINGS" }),
        json(201, { id: "{9}", name: "Meetings 2" })
      );

      expect(await excel.ensureTab(ACCOUNT, "book-1", null)).toBe("{9}");
      const added = requestOf(fetch, 1);
      expect(added.method).toBe("POST");
      expect(added.path).toBe(`${WORKBOOK_PATH}/worksheets/add`);
      expect(added.json()).toEqual({ name: "Meetings 2" });
    });

    it("adds the tab again when someone deleted it", async () => {
      const { excel } = excelWith(
        tabs({ id: "{1}", name: "Sheet1" }),
        json(201, { id: "{11}", name: "Meetings" })
      );

      expect(await excel.ensureTab(ACCOUNT, "book-1", "{7}")).toBe("{11}");
    });
  });

  describe("write", () => {
    it("fills a plain tab, with real dates, then makes it a table", async () => {
      const tab = worksheetWith({ usedRows: 3 });

      await tab.write();

      expect(tab.calls()).toEqual([
        "GET /tables",
        "PATCH /range(address='A1:C3')",
        USED_RANGE,
        "POST /tables/add",
      ]);
      expect(tab.sentTo("GET /tables")?.url.searchParams.get("$select")).toBe(
        "id"
      );
      expect(tab.sentTo("PATCH /range(address='A1:C3')")?.body).toEqual({
        numberFormat: [
          ["@", "@", "@"],
          ["dd/mm/yyyy", "@", "@"],
          ["dd/mm/yyyy", "@", "@"],
        ],
        values: [
          ["Date", "Guests", "Format"],
          [46_398, "Gina", "Online"],
          [46_399, "Hugo", "In person"],
        ],
      });
      expect(tab.sentTo("POST /tables/add")?.body).toEqual({
        address: "A1:C3",
        hasHeaders: true,
      });
    });

    it("only rewrites the cells of a table already the right size", async () => {
      const tab = worksheetWith({ tables: [ourTable(3)], usedRows: 3 });

      await tab.write();

      expect(tab.calls()).toEqual([
        "GET /tables",
        "GET /tables/{T1}/range",
        "PATCH /range(address='A1:C3')",
        USED_RANGE,
      ]);
      expect(
        tab.sentTo("GET /tables/{T1}/range")?.url.searchParams.get("$select")
      ).toBe("rowIndex,columnIndex,rowCount,columnCount");
    });

    it("encodes a table's ID in the path", async () => {
      const tab = worksheetWith({
        tables: [{ ...ourTable(3), id: "{T/1}" }],
        usedRows: 3,
      });

      await tab.write();

      expect(tab.sentTo("GET /tables/{T/1}/range")?.url.pathname).toContain(
        "/tables/%7BT%2F1%7D/range"
      );
    });

    it("grows a table that is too short from inside, before writing", async () => {
      const tab = worksheetWith({ tables: [ourTable(2)], usedRows: 4 });

      await tab.write({
        columns: COLUMNS,
        rows: [...TABLE.rows, [46_400, "Ivy", "Online"]],
      });

      expect(tab.calls()).toEqual([
        "GET /tables",
        "GET /tables/{T1}/range",
        "POST /range(address='A2:C3')/insert",
        "PATCH /range(address='A1:C4')",
        USED_RANGE,
      ]);
      expect(tab.sentTo("POST /range(address='A2:C3')/insert")?.body).toEqual({
        shift: "Down",
      });
    });

    it("shrinks a table that is too long after writing, with its filters cleared", async () => {
      const tab = worksheetWith({ tables: [ourTable(6)], usedRows: 3 });

      await tab.write();

      expect(tab.calls()).toEqual([
        "GET /tables",
        "GET /tables/{T1}/range",
        "PATCH /range(address='A1:C3')",
        "POST /tables/{T1}/clearFilters",
        "POST /range(address='A4:C6')/delete",
        USED_RANGE,
      ]);
      expect(tab.sentTo("POST /range(address='A4:C6')/delete")?.body).toEqual({
        shift: "Up",
      });
    });

    it.each([
      ["off the first row", { rowIndex: 1 }],
      ["off the first column", { columnIndex: 1 }],
      ["wider than the columns", { columnCount: 4 }],
      ["narrower than the columns", { columnCount: 2 }],
    ])(
      "turns a table %s back into cells before writing, and makes its own",
      async (_case, shape) => {
        const tab = worksheetWith({
          tables: [{ ...ourTable(3), ...shape }],
          usedRows: 3,
        });

        await tab.write();

        expect(tab.calls()).toEqual([
          "GET /tables",
          "GET /tables/{T1}/range",
          "POST /tables/{T1}/convertToRange",
          "PATCH /range(address='A1:C3')",
          USED_RANGE,
          "POST /tables/add",
        ]);
      }
    );

    it("keeps its own table when another on the tab is turned back into cells", async () => {
      const tab = worksheetWith({
        tables: [{ ...ourTable(3), id: "{T0}", columnIndex: 5 }, ourTable(3)],
        usedRows: 3,
      });

      await tab.write();

      expect(tab.calls().slice(-3)).toEqual([
        "POST /tables/{T0}/convertToRange",
        "PATCH /range(address='A1:C3')",
        USED_RANGE,
      ]);
      expect(tab.calls()).not.toContain("POST /tables/{T1}/convertToRange");
    });

    it("gives a table with no meetings one blank row", async () => {
      const tab = worksheetWith({ usedRows: 1 });

      await tab.write({ columns: COLUMNS, rows: [] });

      expect(tab.sentTo("PATCH /range(address='A1:C2')")?.body).toEqual({
        numberFormat: [
          ["@", "@", "@"],
          ["dd/mm/yyyy", "@", "@"],
        ],
        values: [
          ["Date", "Guests", "Format"],
          ["", "", ""],
        ],
      });
      expect(tab.sentTo("POST /tables/add")?.body).toEqual({
        address: "A1:C2",
        hasHeaders: true,
      });
    });

    it("keeps the blank row of a table whose last meeting went", async () => {
      const tab = worksheetWith({ tables: [ourTable(3)], usedRows: 1 });

      await tab.write({ columns: COLUMNS, rows: [] });

      expect(tab.calls()).toContain("POST /range(address='A3:C3')/delete");
    });

    it.each(["=1+1", "+65 1234", "-x", "@sum", "'quoted"])(
      "keeps the name %s from being read as a formula",
      async (name) => {
        const tab = worksheetWith({ usedRows: 2 });

        await tab.write({ columns: COLUMNS, rows: [[46_398, name, "Online"]] });

        expect(tab.sentTo("PATCH /range(address='A1:C2')")?.body).toMatchObject(
          {
            values: [
              ["Date", "Guests", "Format"],
              [46_398, `'${name}`, "Online"],
            ],
          }
        );
      }
    );

    it("clears rows left below by an older sync before making the table", async () => {
      const tab = worksheetWith({ usedRows: 6 });

      await tab.write();

      expect(tab.calls()).toEqual([
        "GET /tables",
        "PATCH /range(address='A1:C3')",
        USED_RANGE,
        "POST /range(address='A4:C6')/clear",
        "POST /tables/add",
      ]);
      expect(tab.sentTo("POST /range(address='A4:C6')/clear")?.body).toEqual({
        applyTo: "Contents",
      });
    });

    describe.each([
      ["GET /tables", []],
      ["GET /tables/{T1}/range", [ourTable(3)]],
      [
        "POST /tables/{T1}/convertToRange",
        [{ ...ourTable(3), columnCount: 4 }],
      ],
      ["POST /range(address='A2:C2')/insert", [ourTable(2)]],
      ["POST /tables/{T1}/clearFilters", [ourTable(6)]],
      ["POST /range(address='A4:C6')/delete", [ourTable(6)]],
      ["POST /tables/add", []],
    ])("when Microsoft refuses %s", (call, tables) => {
      const failureOf = async (status: number) => {
        const tab = worksheetWith({ tables, refuse: { call, status } });
        const failure = await tab.write().catch((error: unknown) => error);
        expect(tab.calls()).toContain(call);

        return failure;
      };

      it.each([401, 403, 404])("reports %i as lost access", async (status) => {
        expect(await failureOf(status)).toBeInstanceOf(WorkbookAccessError);
      });

      it("reports 409 as a failure to retry", async () => {
        const failure = await failureOf(409);

        expect(failure).toBeInstanceOf(Error);
        expect(failure).not.toBeInstanceOf(WorkbookAccessError);
      });
    });
  });

  it.each([401, 403, 404])(
    "reports a workbook Microsoft answers %i for as lost access",
    async (status) => {
      const { excel } = excelWith(json(status));

      await expect(
        excel.ensureTab(ACCOUNT, "book-1", "{7}")
      ).rejects.toBeInstanceOf(WorkbookAccessError);
    }
  );

  it("reports a refused token refresh as lost access", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const excel = createMicrosoftExcel({
      fetch,
      getAccessToken: () => Promise.reject(new Error("invalid_grant")),
    });

    await expect(excel.create(ACCOUNT, "Interviews")).rejects.toBeInstanceOf(
      WorkbookAccessError
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([409, 423, 429, 500])(
    "treats an answer of %i, as for a locked workbook, as a failure to retry",
    async (status) => {
      const { excel } = excelWith(json(status));

      const failure = await excel
        .write(ACCOUNT, "book-1", "{7}", TABLE)
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(WorkbookAccessError);
    }
  );
});
