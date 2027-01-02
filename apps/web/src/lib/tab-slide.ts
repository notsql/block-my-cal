import { EVENT_TABS } from "@/routes/_auth/events/$eventId/-components/event-tab-list";

const TAB_PATH = /^\/events\/(?<eventId>[^/]+)\/(?<tab>[^/]+)/u;

const placeOf = (path: string) => {
  const { eventId, tab } = TAB_PATH.exec(path)?.groups ?? {};
  const index = EVENT_TABS.findIndex(({ to }) => to.endsWith(`/${tab}`));

  return { eventId, index };
};

// Which way the pages slide between two of an event's tabs: the way the tabs lie. index.css
// does the sliding.
export const tabSlide = (from: string, to: string): string[] => {
  const left = placeOf(from);
  const opened = placeOf(to);

  if (left.eventId !== opened.eventId || left.index === opened.index) {
    return [];
  }

  if (left.index === -1 || opened.index === -1) {
    return [];
  }

  return [opened.index > left.index ? "tab-right" : "tab-left"];
};
