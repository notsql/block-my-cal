import { z } from "zod";

import type {
  MeetingColumn,
  MeetingTable,
} from "../../services/meeting-rows.service";
import type { ClientConfig, LinkedAccount } from "../shared/access";
import { AccessError, accessTokenFor } from "../shared/access";

import { BLANK_WORKBOOK_TAB, blankWorkbook } from "./blank-workbook";

// Plain calls to Microsoft Graph, as with Outlook. Microsoft documents its workbook calls for
// work and school accounts only; they answer for personal ones too, but may stop.
const DRIVE_URL = "https://graph.microsoft.com/v1.0/me/drive";
const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const MAX_FILE_NAME_LENGTH = 100;

export interface ExcelClient {
  // The new workbook's tab is known only by its name; ensureTab finds its ID.
  create: (
    account: LinkedAccount,
    title: string
  ) => Promise<{ webUrl: string; workbookId: string; worksheetId: string }>;
  // The tab meetings are written to: the one given if it is still there, else a new one.
  ensureTab: (
    account: LinkedAccount,
    workbookId: string,
    worksheetId: string | null
  ) => Promise<string>;
  // Where the workbook opens in a browser.
  findUrl: (account: LinkedAccount, workbookId: string) => Promise<string>;
  write: (
    account: LinkedAccount,
    workbookId: string,
    worksheetId: string,
    table: MeetingTable
  ) => Promise<void>;
}

// Microsoft no longer lets bmc reach the workbook: access was revoked, or the file is gone.
export class WorkbookAccessError extends AccessError {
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
const tablesSchema = z.object({ value: z.array(z.object({ id: z.string() })) });
const tableRangeSchema = z.object({
  columnCount: z.number(),
  columnIndex: z.number(),
  rowCount: z.number(),
  rowIndex: z.number(),
});

type ExcelTable = z.infer<typeof tableRangeSchema> & { path: string };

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

const toCell = (value: number | string): number | string =>
  typeof value === "string" && FORMULA_START.test(value) ? `'${value}` : value;

const TEXT_FORMAT = "@";
const DATE_FORMAT = "dd/mm/yyyy";

const formatOf = ({ type }: MeetingColumn): string =>
  type === "date" ? DATE_FORMAT : TEXT_FORMAT;

const FIRST_COLUMN_CODE = "A".charCodeAt(0);

// The table is a handful of columns, well short of Z.
const lastColumn = (columns: MeetingColumn[]): string =>
  String.fromCharCode(FIRST_COLUMN_CODE + columns.length - 1);

const workbookPath = (workbookId: string): string =>
  `/items/${encodeURIComponent(workbookId)}/workbook/worksheets`;

export const createMicrosoftExcel = (config: ClientConfig): ExcelClient => {
  const fetch = config.fetch ?? globalThis.fetch;

  // A workbook someone has locked answers 409 or 423, which a later try can get past.
  const call = async (
    account: LinkedAccount,
    request: {
      body?: string | Uint8Array<ArrayBuffer>;
      contentType?: string;
      method: string;
      path: string;
    }
  ): Promise<Response> => {
    const token = await accessTokenFor(config, account, WorkbookAccessError);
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

  const listTables = async (
    account: LinkedAccount,
    tab: string
  ): Promise<ExcelTable[]> => {
    const response = await call(account, {
      method: "GET",
      path: `${tab}/tables?$select=id`,
    });
    const { value } = tablesSchema.parse(await response.json());
    const tables: ExcelTable[] = [];

    for (const { id } of value) {
      const path = `${tab}/tables/${encodeURIComponent(id)}`;
      // biome-ignore lint/performance/noAwaitInLoops: Graph wants one call at a time on a workbook.
      const range = await call(account, {
        method: "GET",
        path: `${path}/range?$select=rowIndex,columnIndex,rowCount,columnCount`,
      });
      tables.push({ ...tableRangeSchema.parse(await range.json()), path });
    }

    return tables;
  };

  // Empties the rows an older sync left below the last one.
  const clearBelow = async (
    account: LinkedAccount,
    tab: string,
    { column, lastRow }: { column: string; lastRow: number }
  ): Promise<void> => {
    const response = await call(account, {
      method: "GET",
      path: `${tab}/usedRange(valuesOnly=true)?$select=rowIndex,rowCount`,
    });
    const { rowCount, rowIndex } = usedSchema.parse(await response.json());
    const lastUsedRow = rowIndex + rowCount;

    if (lastUsedRow <= lastRow) {
      return;
    }

    await call(account, {
      method: "POST",
      path: `${tab}/range(address='A${lastRow + 1}:${column}${lastUsedRow}')/clear`,
      body: JSON.stringify({ applyTo: "Contents" }),
    });
  };

  // Written first and cleared after, so the tab never stands empty; Graph cannot do both in
  // one request. Graph cannot resize a table either, so ours grows and shrinks as cells are
  // inserted and deleted inside it.
  const write: ExcelClient["write"] = async (
    account,
    workbookId,
    worksheetId,
    { columns, rows }
  ) => {
    const tab = `${workbookPath(workbookId)}/${encodeURIComponent(worksheetId)}`;
    const column = lastColumn(columns);
    // A table cannot be only a header, so an empty one has a blank row.
    const body = rows.length > 0 ? rows : [columns.map(() => "")];
    const lastRow = 1 + body.length;
    const address = `A1:${column}${lastRow}`;

    const tables = await listTables(account, tab);
    const ours = tables.find(
      ({ columnCount, columnIndex, rowIndex }) =>
        rowIndex === 0 && columnIndex === 0 && columnCount === columns.length
    );
    const oldLastRow = ours?.rowCount ?? lastRow;

    for (const other of tables.filter((one) => one !== ours)) {
      // biome-ignore lint/performance/noAwaitInLoops: Graph wants one call at a time on a workbook.
      await call(account, {
        method: "POST",
        path: `${other.path}/convertToRange`,
      });
    }

    if (oldLastRow < lastRow) {
      await call(account, {
        method: "POST",
        path: `${tab}/range(address='A2:${column}${lastRow - oldLastRow + 1}')/insert`,
        body: JSON.stringify({ shift: "Down" }),
      });
    }

    await call(account, {
      method: "PATCH",
      path: `${tab}/range(address='${address}')`,
      body: JSON.stringify({
        numberFormat: [
          columns.map(() => TEXT_FORMAT),
          ...body.map(() => columns.map(formatOf)),
        ],
        values: [columns.map(({ name }) => name), ...body].map((row) =>
          row.map(toCell)
        ),
      }),
    });

    // Excel refuses to delete rows while the table is filtered.
    if (ours && oldLastRow > lastRow) {
      await call(account, {
        method: "POST",
        path: `${ours.path}/clearFilters`,
      });
      await call(account, {
        method: "POST",
        path: `${tab}/range(address='A${lastRow + 1}:${column}${oldLastRow}')/delete`,
        body: JSON.stringify({ shift: "Up" }),
      });
    }

    await clearBelow(account, tab, { column, lastRow });

    if (!ours) {
      await call(account, {
        method: "POST",
        path: `${tab}/tables/add`,
        body: JSON.stringify({ address, hasHeaders: true }),
      });
    }
  };

  return { create, ensureTab, findUrl, write };
};
