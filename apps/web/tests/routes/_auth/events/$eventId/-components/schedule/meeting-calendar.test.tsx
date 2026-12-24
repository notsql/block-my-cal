import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MeetingCalendar } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-calendar";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";

import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../event-fixture";
import { meetingFixture, teams } from "./meeting-fixture";

vi.mock("@/utils/orpc", () => {
  const mutation = () => ({
    mutationOptions: (options: object) => options,
  });

  return {
    orpc: {
      meeting: {
        cancel: mutation(),
        release: mutation(),
        list: { key: () => ["meeting", "list"] },
        listMine: { key: () => ["meeting", "listMine"] },
      },
      meetingEdit: { reassign: mutation() },
      guest: { list: { key: () => ["guest", "list"] } },
    },
  };
});

const NAME = "Sat 09/01 10:00–10:30";
const ALAN = /Alan Turing/u;
const ANY_ACTIONS = /Meeting actions/u;

// 18/01/2027, in the event's second week.
const later = meetingFixture({
  id: "mtg_01jh0000000000000000000002",
  startsAt: new Date("2027-01-18T06:00:00Z"),
  endsAt: new Date("2027-01-18T06:30:00Z"),
  guests: [
    {
      acceptedAt: null,
      email: "alan@example.com",
      id: "gst_01jh0000000000000000000002",
      name: "Alan Turing",
    },
  ],
});

const renderCalendar = (
  meetings: Meeting[] = [meetingFixture(), later],
  event = eventFixture()
) =>
  renderWithRouter(
    <MeetingCalendar event={event} meetings={meetings} teams={teams} />
  );

describe("MeetingCalendar", () => {
  it("puts each meeting in its day's column on its time's row", async () => {
    renderCalendar();

    const grid = await screen.findByRole("table", {
      name: "Meetings by day and time",
    });
    const block = within(grid).getByRole("button", {
      name: `Grace Hopper, ${NAME}`,
    });
    const row = block.closest("tr");
    const cells = [...(row?.children ?? [])];
    const headings = within(grid)
      .getAllByRole("columnheader")
      .map((heading) => heading.textContent);

    expect(row?.querySelector("th")?.textContent).toBe("10:00");
    expect(headings[cells.indexOf(block.closest("td") as Element)]).toBe(
      "Sat 09/01"
    );
  });

  it("pages through the event a week at a time", async () => {
    renderCalendar();

    await screen.findByRole("button", { name: `Grace Hopper, ${NAME}` });
    expect(screen.queryByRole("button", { name: ALAN })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Next days" }));

    await screen.findByRole("button", {
      name: "Alan Turing, Mon 18/01 14:00–14:30",
    });
  });

  it("opens a meeting's details and actions", async () => {
    renderCalendar();

    fireEvent.click(
      await screen.findByRole("button", { name: `Grace Hopper, ${NAME}` })
    );

    const details = await screen.findByRole("dialog", { name: NAME });
    within(details).getByText("Hedy Lamarr");
    within(details).getByText("Software");
    within(details).getByRole("button", { name: `Meeting actions, ${NAME}` });
  });

  it("only shows hosts the details", async () => {
    renderCalendar(undefined, eventFixture({ role: "host" }));

    fireEvent.click(
      await screen.findByRole("button", { name: `Grace Hopper, ${NAME}` })
    );

    const details = await screen.findByRole("dialog", { name: NAME });
    expect(
      within(details).queryByRole("button", { name: ANY_ACTIONS })
    ).toBeNull();
  });

  it("writes days and times the way the person chose", async () => {
    renderWithPreferences(
      <MeetingCalendar
        event={eventFixture()}
        meetings={[meetingFixture(), later]}
        teams={teams}
      />,
      { dateFormat: "mdy", timeFormat: "12h" }
    );

    await screen.findByRole("button", {
      name: "Grace Hopper, Sat 01/09 10:00 am–10:30 am",
    });
    screen.getByRole("columnheader", { name: "Sat 01/09" });
    screen.getByRole("rowheader", { name: "10:00 am" });
    screen.getByText("01/09 – 01/15");
  });

  // Paging starts on the event's first day, a Saturday here, whatever day weeks start on.
  it("pages by the event's days, not the person's week", async () => {
    renderWithPreferences(
      <MeetingCalendar
        event={eventFixture()}
        meetings={[meetingFixture()]}
        teams={teams}
      />,
      { weekStart: "sunday" }
    );

    const [, firstDay] = await screen.findAllByRole("columnheader");

    expect(firstDay?.textContent).toBe("Sat 09/01");
  });
});
