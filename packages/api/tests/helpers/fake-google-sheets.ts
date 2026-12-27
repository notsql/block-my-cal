import type { CellValue, FakeSpreadsheets } from "./fake-spreadsheets";
import {
  EVALUATED,
  findTab,
  hasRepeats,
  jsonResponse,
  RefusedRequest,
  setCell,
  visibleRows,
} from "./fake-spreadsheets";

const MAX_CELL_LENGTH = 50_000;
const FILE_PATH =
  /^\/v4\/spreadsheets(?:\/(?<id>[^/:]+))?(?<batch>:batchUpdate)?$/u;

interface GridRange {
  endColumnIndex?: number;
  endRowIndex?: number;
  sheetId: number;
  startColumnIndex?: number;
  startRowIndex?: number;
}

interface Table {
  columnProperties: { columnName: string }[];
  name: string;
  range: GridRange;
  tableId: string;
}

interface Tab {
  cells: CellValue[][];
  columnCount: number;
  id: number;
  rowCount: number;
  tables: Table[];
  title: string;
}

interface CellData {
  userEnteredValue?: {
    formulaValue?: string;
    numberValue?: number;
    stringValue?: string;
  };
}

interface SheetRequest {
  addSheet?: { properties: { sheetId?: number; title: string } };
  addTable?: { table: Omit<Table, "tableId"> };
  appendDimension?: { dimension: string; length: number; sheetId: number };
  clearBasicFilter?: object;
  deleteBanding?: object;
  deleteTable?: { tableId: string };
  updateCells?: {
    range?: GridRange;
    rows?: { values?: CellData[] }[];
    start?: { columnIndex?: number; rowIndex?: number; sheetId: number };
  };
  updateSheetProperties?: object;
  updateTable?: { table: Partial<Table> & { tableId: string } };
}

const newTab = (id: number, title: string): Tab => ({
  id,
  title,
  cells: [],
  tables: [],
  rowCount: 1000,
  columnCount: 26,
});

const shownValue = ({ userEnteredValue }: CellData): CellValue => {
  if (userEnteredValue?.formulaValue !== undefined) {
    return EVALUATED;
  }

  const text = userEnteredValue?.stringValue ?? "";

  if (text.length > MAX_CELL_LENGTH) {
    throw new RefusedRequest(`A cell holds ${MAX_CELL_LENGTH} characters`);
  }

  return userEnteredValue?.numberValue ?? text;
};

const tabById = (tabs: Tab[], id: number): Tab => {
  const found = tabs.find((tab) => tab.id === id);

  if (!found) {
    throw new RefusedRequest(`No sheet with ID ${id}`);
  }

  return found;
};

const updateCells = (
  tabs: Tab[],
  { range, rows = [], start }: NonNullable<SheetRequest["updateCells"]>
): void => {
  const tab = tabById(tabs, range?.sheetId ?? start?.sheetId ?? 0);
  const top = range?.startRowIndex ?? start?.rowIndex ?? 0;
  const left = range?.startColumnIndex ?? start?.columnIndex ?? 0;

  // A range is emptied wherever the rows given do not reach.
  if (range) {
    const bottom = range.endRowIndex ?? tab.rowCount;
    const right = range.endColumnIndex ?? tab.columnCount;
    tab.cells = tab.cells.map((row, at) =>
      at >= top && at < bottom
        ? row.map((value, column) =>
            column >= left && column < right ? "" : value
          )
        : row
    );
  }

  for (const [down, { values = [] }] of rows.entries()) {
    for (const [across, cell] of values.entries()) {
      if (top + down >= tab.rowCount || left + across >= tab.columnCount) {
        throw new RefusedRequest("Cells are written outside the grid");
      }

      setCell(tab.cells, top + down, left + across, shownValue(cell));
    }
  }
};

// Google shows a table's column names as its header row, and refuses a repeated one.
const checkTable = (tab: Tab, table: Table): void => {
  const names = table.columnProperties.map(({ columnName }) => columnName);
  const {
    endColumnIndex = 0,
    endRowIndex = 0,
    startRowIndex = 0,
  } = table.range;

  if (hasRepeats(names)) {
    throw new RefusedRequest("Two columns of a table share a name");
  }

  if (endRowIndex > tab.rowCount || endColumnIndex > tab.columnCount) {
    throw new RefusedRequest("The table is outside the grid");
  }

  for (const [at, name] of names.entries()) {
    setCell(
      tab.cells,
      startRowIndex,
      (table.range.startColumnIndex ?? 0) + at,
      name
    );
  }
};

export const fakeGoogleSheets = (): FakeSpreadsheets => {
  const files = new Map<string, Tab[]>();
  const failures: { step: "add" | "write"; title: string }[] = [];
  let tableCount = 0;

  // Null when the request is not about a table.
  const applyToTables = (tabs: Tab[], request: SheetRequest): object | null => {
    if (request.deleteTable) {
      const { tableId } = request.deleteTable;

      for (const tab of tabs) {
        tab.tables = tab.tables.filter((table) => table.tableId !== tableId);
      }

      return {};
    }

    if (request.addTable) {
      const { table } = request.addTable;
      const tab = tabById(tabs, table.range.sheetId);
      const names = tabs.flatMap(({ tables }) =>
        tables.map(({ name }) => name)
      );

      if (hasRepeats([...names, table.name])) {
        throw new RefusedRequest(`There is already a table "${table.name}"`);
      }

      tableCount += 1;
      const added = { ...table, tableId: `table-${tableCount}` };
      checkTable(tab, added);
      tab.tables.push(added);

      return { addTable: { table: added } };
    }

    if (request.updateTable) {
      const { table } = request.updateTable;

      for (const tab of tabs) {
        const current = tab.tables.find((one) => one.tableId === table.tableId);

        if (current) {
          Object.assign(current, table);
          checkTable(tab, current);

          return {};
        }
      }

      throw new RefusedRequest(`No table ${table.tableId}`);
    }

    return null;
  };

  const apply = (tabs: Tab[], request: SheetRequest): object => {
    if (request.addSheet) {
      const { sheetId, title } = request.addSheet.properties;
      const id = sheetId ?? Math.max(-1, ...tabs.map((tab) => tab.id)) + 1;

      if (tabs.some((tab) => tab.title === title || tab.id === id)) {
        throw new RefusedRequest(`There is already a sheet "${title}"`);
      }

      tabs.push(newTab(id, title));

      return { addSheet: { properties: { sheetId: id, title } } };
    }

    if (request.appendDimension) {
      const { dimension, length, sheetId } = request.appendDimension;
      const tab = tabById(tabs, sheetId);
      tab[dimension === "ROWS" ? "rowCount" : "columnCount"] += length;

      return {};
    }

    if (request.updateCells) {
      updateCells(tabs, request.updateCells);

      return {};
    }

    const changed = applyToTables(tabs, request);

    if (changed) {
      return changed;
    }

    if (
      request.clearBasicFilter ||
      request.deleteBanding ||
      request.updateSheetProperties
    ) {
      return {};
    }

    throw new RefusedRequest(
      `The fake does not know the request ${Object.keys(request).join()}`
    );
  };

  const isFailing = (tabs: Tab[], requests: SheetRequest[]): boolean => {
    const at = failures.findIndex(({ step, title }) =>
      requests.some(({ addSheet, updateCells: write }) => {
        if (step === "add") {
          return addSheet?.properties.title === title;
        }

        const id = write?.range?.sheetId ?? write?.start?.sheetId;

        return tabs.some((tab) => tab.id === id && tab.title === title);
      })
    );

    if (at === -1) {
      return false;
    }

    failures.splice(at, 1);

    return true;
  };

  // All the requests of a batch happen, or none do.
  const batchUpdate = (fileId: string, requests: SheetRequest[]): Response => {
    const tabs = structuredClone(files.get(fileId) ?? []);

    if (isFailing(tabs, requests)) {
      return jsonResponse(503);
    }

    const replies = requests.map((request) => apply(tabs, request));
    files.set(fileId, tabs);

    return jsonResponse(200, { spreadsheetId: fileId, replies });
  };

  const create = (body: {
    sheets?: { properties: { title: string } }[];
  }): Response => {
    const fileId = `created-${files.size + 1}`;
    const tabs = (body.sheets ?? [{ properties: { title: "Sheet1" } }]).map(
      ({ properties }, id) => newTab(id, properties.title)
    );
    files.set(fileId, tabs);

    return jsonResponse(200, {
      spreadsheetId: fileId,
      sheets: tabs.map(({ id, title }) => ({
        properties: { sheetId: id, title },
      })),
    });
  };

  const describeFile = (tabs: Tab[]): Response =>
    jsonResponse(200, {
      sheets: tabs.map(({ columnCount, id, rowCount, tables, title }) => ({
        properties: {
          sheetId: id,
          title,
          gridProperties: { rowCount, columnCount },
        },
        tables,
      })),
    });

  const answer = (url: URL, init?: RequestInit): Response => {
    const { batch, id } = url.pathname.match(FILE_PATH)?.groups ?? {};
    const body = init?.body ? JSON.parse(String(init.body)) : {};

    if (id === undefined) {
      return create(body);
    }

    const tabs = files.get(id);

    if (!tabs) {
      return jsonResponse(404);
    }

    return batch ? batchUpdate(id, body.requests) : describeFile(tabs);
  };

  return {
    addFile: (fileId, tabs) => {
      files.set(
        fileId,
        Object.entries(tabs).map(([title, cells], id) => ({
          ...newTab(id, title),
          cells,
        }))
      );
    },
    failOnce: (step, title) => {
      failures.push({ step, title });
    },
    // A refusal is thrown rather than answered with 400, so that the failed job says why.
    fetch: (input, init) =>
      Promise.resolve().then(() => answer(new URL(String(input)), init)),
    removeTab: (fileId, title) => {
      const gone = findTab(files, fileId, title);
      files.set(
        fileId,
        (files.get(fileId) ?? []).filter((tab) => tab !== gone)
      );
    },
    renameTab: (fileId, title, to) => {
      findTab(files, fileId, title).title = to;
    },
    rows: (fileId, title) => visibleRows(findTab(files, fileId, title).cells),
    titles: (fileId) => (files.get(fileId) ?? []).map(({ title }) => title),
  };
};
