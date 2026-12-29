import type { EventSettings } from "@bmc/models/event";
import type { Preferences } from "@bmc/models/user";
import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { QueryClient, useQuery } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

import { FormatProvider } from "@/components/format-provider";
import type { EventDetail } from "@/routes/_auth/events/$eventId/-components/event-detail";
import { ShareDialog } from "@/routes/_auth/events/$eventId/-components/share-dialog";
import { orpc } from "@/utils/orpc";

import { api } from "../../../../../api-fake";
import { click } from "../../../../../click";
import { isDisabled } from "../../../../../is-disabled";
import { waitForLoadedCode } from "../../../../../loaded-code";
import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

type View = "Allowed emails" | "Closing date" | "Share";

export const CHANGE_DATE = "Change closing date";
export const SET_DATE = "Set closing date";
export const MANAGE = "Manage allowed emails";
export const CLOSES_AT = "Closes 20/01/2027, 18:00 (Singapore Standard Time)";
export const BEFORE_CLOSING = new Date("2027-01-10T04:00:00Z");
export const AFTER_CLOSING = new Date("2027-01-21T04:00:00Z");

// No setting is at its default, so one that is dropped or reset shows in what is saved.
const SETTINGS: EventSettings = {
  access: "open",
  allowLateChanges: true,
  allowedEmails: ["@example.com"],
  autoReassign: true,
  // In the event's own time zone.
  bulkDeadline: "2027-01-20T18:00",
  changeScope: "times_only",
  endTime: "17:00",
  endsOn: "2027-01-23",
  format: "hybrid",
  groupCap: 3,
  hostsPerTeam: 2,
  maxTeams: 2,
  mode: "bulk",
  name: "Robotics Society Recruitment",
  requireRoom: true,
  slotMinutes: 45,
  startTime: "09:00",
  startsOn: "2027-01-09",
  thankYouMessage: "See you there.",
  timeZone: "Asia/Singapore",
  verifyEmail: true,
};

export const EVENT = eventFixture({
  ...SETTINGS,
  bulkDeadline: new Date("2027-01-20T10:00:00Z"),
  status: "open",
});

// What a save sends: these changes, with every other setting as it was.
export const sent = (changed: Partial<EventSettings> = {}) => ({
  ...SETTINGS,
  ...changed,
  eventId: EVENT.id,
});

export const saves = (): unknown[] =>
  api("event.update").mock.calls.map(([input]) => input);

export const findView = async (name: View): Promise<HTMLElement> =>
  await screen.findByRole("dialog", { name });

export const button = (name: string): HTMLElement =>
  within(screen.getByRole("dialog")).getByRole("button", { name });

export const queryButton = (name: string): HTMLElement | null =>
  within(screen.getByRole("dialog")).queryByRole("button", { name });

export const openShare = async (): Promise<HTMLElement> => {
  click(await screen.findByRole("button", { name: "Share" }));
  await waitForLoadedCode();

  return await findView("Share");
};

export const openClosingDate = async (): Promise<HTMLElement> => {
  click(button(CHANGE_DATE));
  await waitForLoadedCode();

  return await findView("Closing date");
};

export const openAllowedEmails = async (): Promise<HTMLElement> => {
  click(button(MANAGE));
  await waitForLoadedCode();

  return await findView("Allowed emails");
};

export const closeShare = async () => {
  click(button("Close"));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
};

export const pressSave = async () => {
  await waitFor(() => {
    expect(isDisabled(button("Save"))).toBe(false);
  });
  click(button("Save"));
};

export const allowedEmails = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Allowed emails" });

export const typeAllowedEmails = (value: string) => {
  fireEvent.change(allowedEmails(), { target: { value } });
};

// The event as its page reads it, so a save reaches the dialog.
const EventPage = () => {
  const { data } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId: EVENT.id } })
  );

  return data === undefined ? null : <ShareDialog event={data} />;
};

// Share, open on its event's page, with a server that keeps what is saved.
export const renderShare = async (
  overrides: Partial<EventDetail> = {},
  preferences: Partial<Preferences> = {}
) => {
  const queryClient = new QueryClient();
  let stored: EventDetail = { ...EVENT, ...overrides };
  const store = ({
    bulkDeadline,
    eventId: _eventId,
    ...settings
  }: EventSettings & { eventId: string }) => {
    stored = {
      ...stored,
      ...settings,
      bulkDeadline:
        bulkDeadline === null ? null : new Date(`${bulkDeadline}:00+08:00`),
    };

    return stored;
  };

  api("event.get").mockImplementation(() => Promise.resolve(stored));
  api("event.update").mockImplementation((input) =>
    Promise.resolve(store(input))
  );
  const { unmount } = renderWithRouter(
    <FormatProvider preferences={{ ...DEFAULT_PREFERENCES, ...preferences }}>
      <EventPage />
    </FormatProvider>,
    "/",
    queryClient
  );
  await openShare();

  // Once this many saves have been sent, answered and read back.
  const saved = async (count: number) => {
    await waitFor(() => {
      expect(saves()).toHaveLength(count);
      expect(queryClient.isMutating() + queryClient.isFetching()).toBe(0);
    });
  };

  // Leaves the next save waiting for its answer.
  const holdNextSave = () => {
    let answer = (): void => undefined;
    api("event.update").mockImplementationOnce(
      (input) =>
        new Promise((resolve) => {
          answer = () => {
            resolve(store(input));
          };
        })
    );

    return () => {
      answer();
    };
  };

  return { holdNextSave, saved, unmount };
};
