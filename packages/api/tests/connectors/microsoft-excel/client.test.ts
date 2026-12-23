import { describe, expect, it, vi } from "vitest";

import {
  createMicrosoftExcel,
  WorkbookAccessError,
} from "../../../src/connectors/microsoft-excel/client";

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

const usedRows = (rowIndex: number, rowCount: number) =>
  json(200, { rowIndex, rowCount });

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
    it("writes the rows as text", async () => {
      const { excel, fetch } = excelWith(json(200), usedRows(0, 2));

      await excel.write(ACCOUNT, "book-1", "{7}", [
        ["Date", "Start"],
        ["11/01/2027", "09:00"],
      ]);

      const sent = requestOf(fetch, 0);
      expect(sent.method).toBe("PATCH");
      expect(sent.path).toBe(
        `${WORKBOOK_PATH}/worksheets/{7}/range(address='A1:B2')`
      );
      expect(sent.json()).toEqual({
        numberFormat: "@",
        values: [
          ["Date", "Start"],
          ["11/01/2027", "09:00"],
        ],
      });
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it.each(["=1+1", "+65 1234", "-x", "@sum", "'quoted"])(
      "keeps the name %s from being read as a formula",
      async (name) => {
        const { excel, fetch } = excelWith(json(200), usedRows(0, 1));

        await excel.write(ACCOUNT, "book-1", "{7}", [[name]]);

        expect(requestOf(fetch, 0).json().values).toEqual([[`'${name}`]]);
      }
    );

    it("clears the rows left below by a longer list, after writing", async () => {
      const { excel, fetch } = excelWith(json(200), usedRows(0, 6), json(200));

      await excel.write(ACCOUNT, "book-1", "{7}", [
        ["Date", "Start"],
        ["11/01/2027", "09:00"],
      ]);

      const cleared = requestOf(fetch, 2);
      expect(cleared.method).toBe("POST");
      expect(cleared.path).toBe(
        `${WORKBOOK_PATH}/worksheets/{7}/range(address='A3:B6')/clear`
      );
      expect(cleared.json()).toEqual({ applyTo: "Contents" });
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
        .write(ACCOUNT, "book-1", "{7}", [["Date"]])
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(WorkbookAccessError);
    }
  );
});
