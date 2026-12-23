import { describe, expect, it, vi } from "vitest";

import {
  createGoogleSheets,
  SheetAccessError,
} from "../../../src/connectors/google-sheets/client";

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

  it("replaces everything on the tab in one request, as plain text", async () => {
    const { sheets, fetch } = sheetsWith(json(200, { replies: [] }));

    await sheets.write(ACCOUNT, "sheet-1", 7, [
      ["Date", "Start"],
      ["11/01/2027", "09:00"],
    ]);

    const sent = requestOf(fetch, 0);
    expect(sent.method).toBe("POST");
    expect(sent.url.pathname).toBe("/v4/spreadsheets/sheet-1:batchUpdate");
    expect(sent.body).toEqual({
      requests: [
        {
          updateCells: {
            range: { sheetId: 7 },
            fields: "userEnteredValue",
          },
        },
        {
          appendCells: {
            sheetId: 7,
            fields: "userEnteredValue",
            rows: [
              {
                values: [
                  { userEnteredValue: { stringValue: "Date" } },
                  { userEnteredValue: { stringValue: "Start" } },
                ],
              },
              {
                values: [
                  { userEnteredValue: { stringValue: "11/01/2027" } },
                  { userEnteredValue: { stringValue: "09:00" } },
                ],
              },
            ],
          },
        },
      ],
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
        .write(ACCOUNT, "sheet-1", 7, [["Date"]])
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(SheetAccessError);
    }
  );
});
