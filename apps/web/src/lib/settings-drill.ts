const SETTINGS_PATH =
  /^(?<settings>\/events\/[^/]+\/settings)(?:\/(?<page>.+?))?\/?$/u;

// How a move between an event's settings pages goes: further in or back out, and which page's
// title is on both sides. index.css slides the pages by these on a phone.
export const settingsDrill = (from: string, to: string): string[] => {
  const left = SETTINGS_PATH.exec(from)?.groups;
  const opened = SETTINGS_PATH.exec(to)?.groups;

  if (left === undefined || opened === undefined) {
    return [];
  }

  if (left.settings !== opened.settings) {
    return [];
  }

  if (left.page === undefined && opened.page !== undefined) {
    return ["drill-in", `title-${opened.page}`];
  }

  if (opened.page === undefined && left.page !== undefined) {
    return ["drill-out", `title-${left.page}`];
  }

  if (opened.page?.startsWith(`${left.page}/`)) {
    return ["drill-in"];
  }

  if (left.page?.startsWith(`${opened.page}/`)) {
    return ["drill-out"];
  }

  return [];
};
