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

const MAX_CELL_LENGTH = 32_767;
const LAST_ROW = 1_048_576;
const LAST_COLUMN = 16_384;
const LETTERS = 26;
const BEFORE_A = 64;

const NEW_FILE = /^\/v1\.0\/me\/drive\/root:/u;
const FILE_PATH = /^\/v1\.0\/me\/drive\/items\/(?<id>[^/]+)(?<rest>.*)$/u;
const TAB_PATH = /^\/workbook\/worksheets\/(?<tab>[^/]+)(?<rest>.*)$/u;
const TABLE_PATH = /^\/tables\/(?<table>[^/]+)(?<rest>.*)$/u;
const RANGE_PATH = /^\/range\(address='(?<address>[^']+)'\)(?<rest>.*)$/u;
const ADDRESS =
  /^(?:.*!)?\$?(?<left>[A-Z]*)\$?(?<top>\d*)(?::\$?(?<right>[A-Z]*)\$?(?<bottom>\d*))?$/u;
const FORMULA_START = /^[=+\-@]/u;

interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

interface Table extends Box {
  id: string;
}

interface Tab {
  cells: CellValue[][];
  id: string;
  tables: Table[];
  title: string;
}

const columnNumber = (letters: string): number =>
  [...letters].reduce(
    (total, letter) => total * LETTERS + letter.charCodeAt(0) - BEFORE_A,
    0
  );

// Rows and columns from 0, both ends included. "B:D" and "4:9" are whole columns and rows.
const boxOf = (address: string): Box => {
  const parts = address.match(ADDRESS)?.groups;

  if (!parts) {
    throw new RefusedRequest(`${address} is not an address`);
  }

  const { bottom, left = "", right, top = "" } = parts;

  return {
    left: (left ? columnNumber(left) : 1) - 1,
    top: Number(top || 1) - 1,
    right: ((right ?? left) ? columnNumber(right ?? left) : LAST_COLUMN) - 1,
    bottom: Number((bottom ?? top) || LAST_ROW) - 1,
  };
};

const overlaps = (one: Box, other: Box): boolean =>
  one.left <= other.right &&
  other.left <= one.right &&
  one.top <= other.bottom &&
  other.top <= one.bottom;

// Excel reads text typed into a cell: a leading apostrophe keeps it as text and is not shown,
// and without a text format a number loses its leading zeros.
const shownValue = (value: CellValue, format: string): CellValue => {
  if (typeof value === "number") {
    return value;
  }

  const isQuoted = value.startsWith("'");
  const text = isQuoted ? value.slice(1) : value;

  if (text.length > MAX_CELL_LENGTH) {
    throw new RefusedRequest(`A cell holds ${MAX_CELL_LENGTH} characters`);
  }

  if (isQuoted) {
    return text;
  }

  if (FORMULA_START.test(text)) {
    return EVALUATED;
  }

  return format !== "@" && text.trim() !== "" && !Number.isNaN(Number(text))
    ? Number(text)
    : text;
};

const headerOf = (tab: Tab, { left, right, top }: Box): string[] =>
  Array.from({ length: right - left + 1 }, (_, at) =>
    String(tab.cells[top]?.[left + at] ?? "")
  );

const checkHeaders = (tab: Tab): void => {
  if (tab.tables.some((table) => hasRepeats(headerOf(tab, table)))) {
    throw new RefusedRequest("Two columns of a table share a name");
  }
};

const patchRange = (
  tab: Tab,
  box: Box,
  body: { numberFormat?: string[][]; values?: (CellValue | null)[][] }
): void => {
  const height = box.bottom - box.top + 1;
  const width = box.right - box.left + 1;

  for (const grid of [body.values, body.numberFormat]) {
    if (
      grid &&
      (grid.length !== height || grid.some((row) => row.length !== width))
    ) {
      throw new RefusedRequest("The values do not match the address");
    }
  }

  for (const [down, row] of (body.values ?? []).entries()) {
    for (const [across, value] of row.entries()) {
      if (value !== null) {
        const format = body.numberFormat?.[down]?.[across] ?? "General";
        setCell(
          tab.cells,
          box.top + down,
          box.left + across,
          shownValue(value, format)
        );
      }
    }
  }

  checkHeaders(tab);
};

const clearRange = (tab: Tab, box: Box): void => {
  tab.cells = Array.from(tab.cells, (row, at) =>
    Array.from(row ?? [], (value, column) =>
      at >= box.top &&
      at <= box.bottom &&
      column >= box.left &&
      column <= box.right
        ? ""
        : (value ?? "")
    )
  );
};

// Moves the cells under the box down by its height, or those below it up over it. A table the
// box lies inside grows or shrinks with it.
const shiftRows = (tab: Tab, box: Box, way: "Down" | "Up"): void => {
  const height = box.bottom - box.top + 1;
  const before = Array.from(tab.cells, (row) => [...(row ?? [])]);
  const crossed = tab.tables.filter((table) =>
    overlaps(table, { ...box, bottom: LAST_ROW })
  );

  if (crossed.some(({ left, right }) => left < box.left || right > box.right)) {
    throw new RefusedRequest("This would move only part of a table");
  }

  for (let row = box.top; row < before.length + height; row += 1) {
    const from = way === "Down" ? row - height : row + height;

    for (let column = box.left; column <= box.right; column += 1) {
      const value = from < box.top ? "" : (before[from]?.[column] ?? "");
      setCell(tab.cells, row, column, value);
    }
  }

  for (const table of crossed) {
    const change = way === "Down" ? height : -height;

    if (table.top >= box.top) {
      table.top += change;
    }

    table.bottom += change;
  }
};

const answerRange = (
  tab: Tab,
  request: { address: string; body: Record<string, unknown>; call: string }
): Response => {
  const { address, body, call } = request;
  const box = boxOf(address);

  if (call === "PATCH ") {
    patchRange(tab, box, body);

    return jsonResponse(200);
  }

  if (call === "POST /clear") {
    clearRange(tab, box);

    return new Response(null, { status: 204 });
  }

  if (call === "POST /insert" && body.shift === "Down") {
    shiftRows(tab, box, "Down");

    return jsonResponse(200);
  }

  if (call === "POST /delete" && body.shift === "Up") {
    shiftRows(tab, box, "Up");

    return new Response(null, { status: 204 });
  }

  throw new RefusedRequest(`The fake does not know the range call ${call}`);
};

const answerTable = (tab: Tab, table: Table, call: string): Response => {
  if (call === "GET /range") {
    return jsonResponse(200, {
      rowIndex: table.top,
      columnIndex: table.left,
      rowCount: table.bottom - table.top + 1,
      columnCount: table.right - table.left + 1,
    });
  }

  if (call === "POST /convertToRange") {
    tab.tables = tab.tables.filter((one) => one !== table);

    return jsonResponse(200);
  }

  if (call === "DELETE ") {
    clearRange(tab, table);
    tab.tables = tab.tables.filter((one) => one !== table);

    return new Response(null, { status: 204 });
  }

  if (call === "POST /clearFilters") {
    return new Response(null, { status: 204 });
  }

  throw new RefusedRequest(`The fake does not know the table call ${call}`);
};

const usedRange = (tab: Tab): Response => {
  const rows = visibleRows(tab.cells);

  // An empty tab answers with its first cell.
  return jsonResponse(200, {
    rowIndex: 0,
    columnIndex: 0,
    rowCount: Math.max(rows.length, 1),
    columnCount: Math.max(rows[0]?.length ?? 0, 1),
  });
};

export const fakeMicrosoftExcel = (): FakeSpreadsheets => {
  const files = new Map<string, Tab[]>();
  const failures: { step: "add" | "write"; title: string }[] = [];
  let tableCount = 0;

  const isFailing = (step: "add" | "write", title: string): boolean => {
    const at = failures.findIndex(
      (one) => one.step === step && one.title === title
    );

    if (at === -1) {
      return false;
    }

    failures.splice(at, 1);

    return true;
  };

  // Like Excel, numbers tabs within their own workbook, so two workbooks can share an ID.
  const addTab = (tabs: Tab[], title: string): Tab => {
    if (hasRepeats([...tabs.map((tab) => tab.title), title])) {
      throw new RefusedRequest(`There is already a worksheet "${title}"`);
    }

    const last = Math.max(0, ...tabs.map(({ id }) => Number(id.slice(1, -1))));
    const added: Tab = { id: `{${last + 1}}`, title, cells: [], tables: [] };
    tabs.push(added);

    return added;
  };

  const addTable = (tab: Tab, address: string): Response => {
    const box = boxOf(address);

    if (tab.tables.some((table) => overlaps(table, box))) {
      throw new RefusedRequest("A table cannot overlap another table");
    }

    tableCount += 1;
    const id = `{T${tableCount}}`;
    tab.tables.push({ ...box, id });
    checkHeaders(tab);

    return jsonResponse(201, { id });
  };

  const answerTab = (
    tab: Tab,
    request: { body: Record<string, unknown>; method: string; path: string }
  ): Response => {
    const { body, method, path } = request;
    const range = path.match(RANGE_PATH)?.groups;

    if (range?.address) {
      if (method === "PATCH" && isFailing("write", tab.title)) {
        return jsonResponse(503);
      }

      return answerRange(tab, {
        body,
        address: range.address,
        call: `${method} ${range.rest}`,
      });
    }

    if (path.startsWith("/usedRange")) {
      return usedRange(tab);
    }

    if (method === "GET" && path === "/tables") {
      return jsonResponse(200, { value: tab.tables.map(({ id }) => ({ id })) });
    }

    if (method === "POST" && path === "/tables/add") {
      return addTable(tab, String(body.address));
    }

    const named = path.match(TABLE_PATH)?.groups;
    const table = tab.tables.find(({ id }) => id === named?.table);

    if (!table) {
      throw new RefusedRequest(`The fake does not know ${method} ${path}`);
    }

    return answerTable(tab, table, `${method} ${named?.rest}`);
  };

  const answerFile = (
    fileId: string,
    request: { body: Record<string, unknown>; method: string; path: string }
  ): Response => {
    const { body, method, path } = request;
    const tabs = files.get(fileId);

    if (!tabs) {
      return jsonResponse(404);
    }

    if (path === "") {
      return jsonResponse(200, {
        id: fileId,
        webUrl: `https://contoso.test/${fileId}`,
      });
    }

    if (path === "/workbook/worksheets") {
      return jsonResponse(200, {
        value: tabs.map(({ id, title }) => ({ id, name: title })),
      });
    }

    if (path === "/workbook/worksheets/add") {
      const title = String(body.name);

      if (isFailing("add", title)) {
        return jsonResponse(503);
      }

      return jsonResponse(201, { id: addTab(tabs, title).id, name: title });
    }

    const { rest = "", tab: ref } = path.match(TAB_PATH)?.groups ?? {};
    const tab = tabs.find(({ id, title }) => id === ref || title === ref);

    return tab
      ? answerTab(tab, { body, method, path: rest })
      : jsonResponse(404);
  };

  const answer = (url: URL, init?: RequestInit): Response => {
    const path = decodeURIComponent(url.pathname);

    // The upload is an empty workbook with one tab, "Meetings".
    if (NEW_FILE.test(path)) {
      const id = `created-${files.size + 1}`;
      const tabs: Tab[] = [];
      addTab(tabs, "Meetings");
      files.set(id, tabs);

      return jsonResponse(201, { id, webUrl: `https://contoso.test/${id}` });
    }

    const { id = "", rest = "" } = path.match(FILE_PATH)?.groups ?? {};

    return answerFile(id, {
      body: init?.body ? JSON.parse(String(init.body)) : {},
      method: init?.method ?? "GET",
      path: rest,
    });
  };

  return {
    addFile: (fileId, contents) => {
      const tabs: Tab[] = [];

      for (const [title, cells] of Object.entries(contents)) {
        addTab(tabs, title).cells = cells;
      }

      files.set(fileId, tabs);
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
