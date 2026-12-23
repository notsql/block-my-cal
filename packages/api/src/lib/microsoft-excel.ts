import { z } from "zod";

import { BLANK_WORKBOOK_TAB, blankWorkbook } from "./blank-workbook";

// Plain calls to Microsoft Graph, as with Outlook. Microsoft documents its workbook calls for
// work and school accounts only; they answer for personal ones too, but may stop.
const DRIVE_URL = "https://graph.microsoft.com/v1.0/me/drive";
const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const MAX_FILE_NAME_LENGTH = 100;

// A linked Better Auth account; its owner is needed to refresh the token.
export interface ExcelAccount {
  id: string;
  userId: string;
}

export interface ExcelClient {
  // The new workbook's tab is known only by its name; ensureTab finds its ID.
  create: (
    account: ExcelAccount,
    title: string
  ) => Promise<{ webUrl: string; workbookId: string; worksheetId: string }>;
  // The tab meetings are written to: the one given if it is still there, else a new one.
  ensureTab: (
    account: ExcelAccount,
    workbookId: string,
    worksheetId: string | null
  ) => Promise<string>;
  // Where the workbook opens in a browser.
  findUrl: (account: ExcelAccount, workbookId: string) => Promise<string>;
  write: (
    account: ExcelAccount,
    workbookId: string,
    worksheetId: string,
    rows: string[][]
  ) => Promise<void>;
}

// Microsoft no longer lets bmc reach the workbook: access was revoked, or the file is gone.
export class WorkbookAccessError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(`[excel] ${message}`, options);
    this.name = "WorkbookAccessError";
  }
}

const REFUSED_STATUSES = new Set([401, 403, 404]);

const fileSchema = z.object({ id: z.string(), webUrl: z.string() });
const tabSchema = z.object({ id: z.string(), name: z.string() });
const tabsSchema = z.object({ value: z.array(tabSchema) });
const usedSchema = z.object({ rowCount: z.number(), rowIndex: z.number() });

// OneDrive refuses these characters in a name, and a full stop or space at either end.
const REFUSED_CHARACTERS = /["*:<>?/\\|]+/gu;
const REFUSED_ENDS = /^[\s.~]+|[\s.]+$/gu;
const SPACES = /\s+/gu;

const fileNameFor = (title: string): string => {
  const name = title
    .replaceAll(REFUSED_CHARACTERS, " ")
    .replaceAll(SPACES, " ")
    .slice(0, MAX_FILE_NAME_LENGTH)
    .replaceAll(REFUSED_ENDS, "");

  return `${name || BLANK_WORKBOOK_TAB}.xlsx`;
};

// "Meetings", or "Meetings 2" and so on. Excel holds names that differ only in case the same.
const freeName = (names: string[]): string => {
  const taken = new Set(names.map((name) => name.toLowerCase()));

  if (!taken.has(BLANK_WORKBOOK_TAB.toLowerCase())) {
    return BLANK_WORKBOOK_TAB;
  }

  let suffix = 2;

  while (taken.has(`${BLANK_WORKBOOK_TAB} ${suffix}`.toLowerCase())) {
    suffix += 1;
  }

  return `${BLANK_WORKBOOK_TAB} ${suffix}`;
};

// A leading apostrophe marks a cell as text and is not shown, so a name such as "=1+1" never
// runs as a formula.
const FORMULA_START = /^[=+\-@']/u;

const toCell = (value: string): string =>
  FORMULA_START.test(value) ? `'${value}` : value;

const FIRST_COLUMN_CODE = "A".charCodeAt(0);

// Rows are a handful of columns, well short of Z.
const lastColumn = (rows: string[][]): string =>
  String.fromCharCode(FIRST_COLUMN_CODE + (rows[0]?.length ?? 1) - 1);

const workbookPath = (workbookId: string): string =>
  `/items/${encodeURIComponent(workbookId)}/workbook/worksheets`;

export const createMicrosoftExcel = (config: {
  fetch?: typeof globalThis.fetch;
  getAccessToken: (account: ExcelAccount) => Promise<string>;
}): ExcelClient => {
  const fetch = config.fetch ?? globalThis.fetch;

  const tokenFor = async (account: ExcelAccount): Promise<string> => {
    try {
      return await config.getAccessToken(account);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new WorkbookAccessError(`Could not refresh access: ${reason}`, {
        cause: error,
      });
    }
  };

  // A workbook someone has locked answers 409 or 423, which a later try can get past.
  const call = async (
    account: ExcelAccount,
    request: {
      body?: string | Uint8Array<ArrayBuffer>;
      contentType?: string;
      method: string;
      path: string;
    }
  ): Promise<Response> => {
    const token = await tokenFor(account);
    const response = await fetch(`${DRIVE_URL}${request.path}`, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": request.contentType ?? "application/json",
      },
      body: request.body,
    });

    if (REFUSED_STATUSES.has(response.status)) {
      throw new WorkbookAccessError(
        `Microsoft refused access with ${response.status}`
      );
    }

    if (!response.ok) {
      throw new Error(`[excel] Microsoft answered ${response.status}`);
    }

    return response;
  };

  // A file of the same name is left alone: OneDrive adds a number to the new one.
  const create: ExcelClient["create"] = async (account, title) => {
    const name = encodeURIComponent(fileNameFor(title));
    const response = await call(account, {
      method: "PUT",
      path: `/root:/${name}:/content?@microsoft.graph.conflictBehavior=rename`,
      contentType: XLSX_TYPE,
      body: blankWorkbook(),
    });
    const { id, webUrl } = fileSchema.parse(await response.json());

    return { workbookId: id, worksheetId: BLANK_WORKBOOK_TAB, webUrl };
  };

  const findUrl: ExcelClient["findUrl"] = async (account, workbookId) => {
    const response = await call(account, {
      method: "GET",
      path: `/items/${encodeURIComponent(workbookId)}?$select=id,webUrl`,
    });

    return fileSchema.parse(await response.json()).webUrl;
  };

  const ensureTab: ExcelClient["ensureTab"] = async (
    account,
    workbookId,
    worksheetId
  ) => {
    const response = await call(account, {
      method: "GET",
      path: `${workbookPath(workbookId)}?$select=id,name`,
    });
    const tabs = tabsSchema.parse(await response.json()).value;
    const known = tabs.find(
      ({ id, name }) => id === worksheetId || name === worksheetId
    );

    if (known) {
      return known.id;
    }

    const added = await call(account, {
      method: "POST",
      path: `${workbookPath(workbookId)}/add`,
      body: JSON.stringify({ name: freeName(tabs.map(({ name }) => name)) }),
    });

    return tabSchema.parse(await added.json()).id;
  };

  // Written first and cleared after, so the tab never stands empty; Graph cannot do both in
  // one request.
  const write: ExcelClient["write"] = async (
    account,
    workbookId,
    worksheetId,
    rows
  ) => {
    const tab = `${workbookPath(workbookId)}/${encodeURIComponent(worksheetId)}`;
    const column = lastColumn(rows);

    await call(account, {
      method: "PATCH",
      path: `${tab}/range(address='A1:${column}${rows.length}')`,
      body: JSON.stringify({
        // Text, so Excel never reads a date or time as a number.
        numberFormat: "@",
        values: rows.map((row) => row.map(toCell)),
      }),
    });

    const response = await call(account, {
      method: "GET",
      path: `${tab}/usedRange(valuesOnly=true)?$select=rowIndex,rowCount`,
    });
    const { rowCount, rowIndex } = usedSchema.parse(await response.json());
    const lastRow = rowIndex + rowCount;

    if (lastRow <= rows.length) {
      return;
    }

    await call(account, {
      method: "POST",
      path: `${tab}/range(address='A${rows.length + 1}:${column}${lastRow}')/clear`,
      body: JSON.stringify({ applyTo: "Contents" }),
    });
  };

  return { create, ensureTab, findUrl, write };
};
