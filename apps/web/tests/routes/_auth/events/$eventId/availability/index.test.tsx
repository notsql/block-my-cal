import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";

import { api, refusal, resetApi } from "../../../../../api-fake";
import { isDisabled } from "../../../../../is-disabled";
import { moveMouse } from "../../../../../move-mouse";
import { openApp } from "../../../../../open-app";
import { signedInAs } from "../../../../../session-at-navigation";
import { stubPhone } from "../../../../../stub-phone";
import { swipe } from "../../../../../swipe";
import { eventFixture } from "../-components/event-fixture";

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../api-fake")).apiFake
);

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn(), useSession: vi.fn() },
}));

const EVENT = eventFixture({ role: "organiser" });
const ADDRESS = `/events/${EVENT.id}/availability`;
const EVERYONE = `${ADDRESS}?view=members`;
const TEN = "Sat 09/01, 10:00 to 10:15";
const FAILED =
  "We couldn't load this availability. Check your connection and try again.";
const LOADING = "Loading availability";
const NINE = "Sat 09/01, 09:00 to 09:15";
const NO_TIMES = " (no availability marked)";
const EVERYONE_FREE = /, everyone free$/u;

// Asia/Singapore, the event's zone, runs 8 hours ahead of UTC all year.
const block = (from: string, to: string, day = "2027-01-09") => ({
  startsAt: new Date(`${day}T${from}:00+08:00`),
  endsAt: new Date(`${day}T${to}:00+08:00`),
});

const ada = {
  acceptedAt: new Date("2027-01-01T00:00:00Z"),
  email: "ada@example.com",
  id: "mem_01jh0000000000000000000001",
  image: null,
  name: "Ada",
  role: "organiser",
  status: "active",
  teamIds: [],
  userId: "user-ada",
};
const grace = {
  ...ada,
  email: "grace@example.com",
  id: "mem_01jh0000000000000000000002",
  name: "Grace",
  role: "host",
  userId: "user-grace",
};
// Invited, and yet to accept.
const linus = {
  ...grace,
  acceptedAt: null,
  email: "linus@example.com",
  id: "mem_01jh0000000000000000000003",
  name: null,
  status: "invited",
  userId: null,
};

// What the server answers when asked for each member's times.
let times: Record<string, () => Promise<object[]>>;

const tab = async (name: string) => await screen.findByRole("tab", { name });
const openTab = async (name: string) => {
  fireEvent.click(await tab(name));
};
const findTable = async () =>
  await screen.findByRole("table", { name: "Everyone's availability" });
const getCell = (table: HTMLElement, name: string) =>
  within(table).getByRole("cell", { name });
const everyoneFreeCells = (table: HTMLElement) =>
  within(table).queryAllByRole("cell", { name: EVERYONE_FREE });
// How dark a cell is: "0" for nobody free, up to "5" for everyone compared.
const levelOf = (cell: HTMLElement) => cell.getAttribute("data-free-level");
const legendItems = () =>
  within(screen.getByRole("list", { name: "Legend" })).getAllByRole("listitem");
const legendText = () => legendItems().map((item) => item.textContent);
// Waits for each legend entry, in order, to be highlighted as free ("true") or not (null).
const findHighlights = async (expected: ("true" | null)[]) => {
  await waitFor(() => {
    expect(legendItems().map((item) => item.getAttribute("data-free"))).toEqual(
      expected
    );
  });
};
const personCheckbox = (name: string) =>
  within(screen.getByRole("list", { name: "Legend" })).getByRole("checkbox", {
    name,
  });
const isChecked = (name: string) =>
  personCheckbox(name).getAttribute("aria-checked") === "true";
const toggle = (...names: string[]) => {
  for (const name of names) {
    fireEvent.click(personCheckbox(name));
  }
};
const legendItem = (name: string) => {
  const item = personCheckbox(name).closest("li");

  if (item === null) {
    throw new Error(`${name} is not in the legend`);
  }

  return item;
};
// Every cell's name and shade, to tell whether the calendar as a whole has changed.
const readCells = (table: HTMLElement) =>
  within(table)
    .getAllByRole("cell")
    .map((cell) => [cell.getAttribute("aria-label"), levelOf(cell)]);
const arrow = (name: "Next days" | "Previous days") =>
  screen.getByRole("button", { name });
const openTooltip = () =>
  document.querySelector<HTMLElement>('[data-slot="tooltip-content"]');
// Waits for the tooltip to be about the cell at `time`, then says who it lists.
const findFreeAt = async (time: string) =>
  await waitFor(
    () => {
      const tooltip = openTooltip();

      if (tooltip === null) {
        throw new Error(`No tooltip is open for ${time}`);
      }

      within(tooltip).getByText(time, { exact: false });
      const list = within(tooltip).getByRole("list", { name: "Free" });

      return within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent);
    },
    { timeout: 3000 }
  );
const tooltipCloses = async () => {
  await waitFor(() => {
    expect(openTooltip()).toBeNull();
  });
};
const ownCell = async (name: string) =>
  await screen.findByRole("button", { name });

beforeEach(() => {
  // Before the event, which then opens on its first day.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-04T01:00:00Z"));
  vi.mocked(toast.success).mockClear();
  resetApi();
  const session = signedInAs(ada.email);
  vi.mocked(authClient.getSession).mockReset().mockResolvedValue(session);
  vi.mocked(authClient.useSession)
    .mockReset()
    .mockReturnValue({ ...(session as object), isPending: false } as never);

  times = {
    [ada.id]: async () => [block("09:00", "10:00")],
    [grace.id]: async () => [block("09:00", "10:30")],
    // Free for only part of the cell from 09:30.
    [linus.id]: async () => [block("09:00", "09:40")],
  };
  api("event.get").mockResolvedValue(EVENT);
  api("eventMember.list").mockResolvedValue([grace, ada, linus]);
  api("availabilityBlock.list").mockImplementation(
    async ({ owner }: { owner: { memberId: string } }) =>
      await times[owner.memberId]?.()
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("everyone's availability", () => {
  it("shades each cell by how many people are free for all of it, with no browser tooltip", async () => {
    const { router } = openApp(ADDRESS);

    await openTab("Everyone");
    const table = await findTable();

    expect(router.state.location.search).toEqual({ view: "members" });
    expect(legendText()).toEqual(["You", "Grace", linus.email]);

    const cells = [
      getCell(table, `${NINE}, everyone free`),
      getCell(table, "Sat 09/01, 09:30 to 09:45, free: You, Grace"),
      getCell(table, `${TEN}, free: Grace`),
      getCell(table, "Sat 09/01, 10:30 to 10:45, nobody free"),
    ];

    expect(cells.map(levelOf)).toEqual(["5", "3", "2", "0"]);
    expect(table.querySelectorAll("td[title]")).toHaveLength(0);
    // 09:00 and 09:15.
    expect(everyoneFreeCells(table)).toHaveLength(2);
  });

  it("lists everyone free in the cell under the mouse, following it from cell to cell until it leaves", async () => {
    openApp(EVERYONE);
    const table = await findTable();
    const nine = getCell(table, `${NINE}, everyone free`);
    const ten = getCell(table, `${TEN}, free: Grace`);

    moveMouse(document.body, nine);

    expect(await findFreeAt(NINE)).toEqual(["You", "Grace", linus.email]);

    moveMouse(nine, ten);

    expect(await findFreeAt(TEN)).toEqual(["Grace"]);

    moveMouse(ten, document.body);

    await tooltipCloses();
  });

  it("lists on hover only the people both checked and free", async () => {
    openApp(EVERYONE);
    const table = await findTable();
    const halfPastNine = "Sat 09/01, 09:30 to 09:45";

    // Grace is free then but unchecked; Linus is checked but not free.
    toggle("Grace");
    moveMouse(document.body, getCell(table, `${halfPastNine}, free: You`));

    expect(await findFreeAt(halfPastNine)).toEqual(["You"]);
  });

  it("has no tooltip for a cell where nobody is free", async () => {
    openApp(EVERYONE);
    const table = await findTable();
    const ten = getCell(table, `${TEN}, free: Grace`);
    const nobody = getCell(table, "Sat 09/01, 10:30 to 10:45, nobody free");

    moveMouse(document.body, ten);
    await findFreeAt(TEN);
    moveMouse(ten, nobody);

    await tooltipCloses();
  });

  it("highlights in the legend whoever is free in the cell under the mouse, ahead of the tooltip, until it leaves", async () => {
    openApp(EVERYONE);
    const table = await findTable();
    const halfPastNine = getCell(
      table,
      "Sat 09/01, 09:30 to 09:45, free: You, Grace"
    );
    const ten = getCell(table, `${TEN}, free: Grace`);
    const nobody = getCell(table, "Sat 09/01, 10:30 to 10:45, nobody free");
    await findHighlights([null, null, null]);

    moveMouse(document.body, halfPastNine);
    await findHighlights(["true", "true", null]);
    expect(openTooltip()).toBeNull();

    moveMouse(halfPastNine, ten);
    await findHighlights([null, "true", null]);

    moveMouse(ten, nobody);
    await findHighlights([null, null, null]);

    moveMouse(nobody, ten);
    await findHighlights([null, "true", null]);

    moveMouse(ten, document.body);
    await findHighlights([null, null, null]);
  });

  it("highlights in the legend only people both checked and free, leaving the checks alone", async () => {
    openApp(EVERYONE);
    const table = await findTable();

    // Grace is free then but unchecked; Linus is checked but not free.
    toggle("Grace");
    moveMouse(
      document.body,
      getCell(table, "Sat 09/01, 09:30 to 09:45, free: You")
    );

    await findHighlights(["true", null, null]);
    expect(["You", "Grace", linus.email].map(isChecked)).toEqual([
      true,
      false,
      true,
    ]);
  });

  it("shows only the times of the person under the mouse in the legend, checked or not, until it leaves", async () => {
    openApp(EVERYONE);
    const table = await findTable();
    const halfPastNine = "Sat 09/01, 09:30 to 09:45";
    toggle("Grace");
    const comparison = readCells(table);

    // Read without waiting, as the times show at once.
    moveMouse(document.body, legendItem("Grace"));

    expect(levelOf(getCell(table, `${NINE}, free: Grace`))).toBe("5");
    expect(levelOf(getCell(table, `${TEN}, free: Grace`))).toBe("5");
    expect(
      levelOf(getCell(table, "Sat 09/01, 10:30 to 10:45, nobody free"))
    ).toBe("0");

    moveMouse(legendItem("Grace"), legendItem(linus.email));

    expect(levelOf(getCell(table, `${NINE}, free: ${linus.email}`))).toBe("5");
    // Free for only part of it.
    expect(levelOf(getCell(table, `${halfPastNine}, nobody free`))).toBe("0");

    moveMouse(legendItem(linus.email), document.body);

    await waitFor(() => {
      expect(readCells(table)).toEqual(comparison);
    });
    expect(["You", "Grace", linus.email].map(isChecked)).toEqual([
      true,
      false,
      true,
    ]);
  });

  it("keeps showing the person under the mouse when they are unchecked, and nothing for somebody with no times", async () => {
    times[linus.id] = async () => [];
    openApp(EVERYONE);
    const table = await findTable();
    const graceBox = personCheckbox("Grace");
    const noTimes = legendItem(`${linus.email}${NO_TIMES}`);

    moveMouse(document.body, graceBox);
    await within(table).findByRole("cell", { name: `${NINE}, free: Grace` });
    fireEvent.click(graceBox);

    expect(isChecked("Grace")).toBe(false);
    expect(levelOf(getCell(table, `${TEN}, free: Grace`))).toBe("5");

    moveMouse(graceBox, noTimes);

    await within(table).findByRole("cell", { name: `${NINE}, nobody free` });
    expect(new Set(readCells(table).map(([, level]) => level))).toEqual(
      new Set(["0"])
    );

    moveMouse(noTimes, document.body);

    // Compared without Grace, who was unchecked meanwhile.
    await within(table).findByRole("cell", { name: `${NINE}, free: You` });
    getCell(table, `${TEN}, nobody free`);
  });

  it("only checks and unchecks on a tap, keeping one person's times for the mouse", async () => {
    openApp(EVERYONE);
    const table = await findTable();
    const graceBox = personCheckbox("Grace");
    const touch = { bubbles: true, pointerId: 2, pointerType: "touch" };

    // A tap also sends mouse events, and none to say the mouse has left.
    for (const type of ["over", "down", "up", "out"]) {
      fireEvent(graceBox, new PointerEvent(`pointer${type}`, touch));
    }
    fireEvent.mouseOver(graceBox);
    fireEvent.mouseMove(graceBox);
    fireEvent.click(graceBox);

    expect(isChecked("Grace")).toBe(false);
    getCell(table, `${NINE}, free: You, ${linus.email}`);

    moveMouse(document.body, graceBox);

    await within(table).findByRole("cell", { name: `${NINE}, free: Grace` });
  });

  it("leaves out of the shade somebody who has marked no times at all", async () => {
    times[grace.id] = async () => [];
    openApp(EVERYONE);
    const table = await findTable();

    expect(legendText()).toEqual(["You", `Grace${NO_TIMES}`, linus.email]);
    expect(levelOf(getCell(table, `${NINE}, everyone free`))).toBe("5");
    // One of the two who have marked times.
    expect(
      levelOf(getCell(table, "Sat 09/01, 09:30 to 09:45, free: You"))
    ).toBe("2");
  });

  it("compares only the people checked, and shades nothing with nobody checked", async () => {
    openApp(EVERYONE);
    const table = await findTable();
    const halfPastNine = "Sat 09/01, 09:30 to 09:45";
    expect(["You", "Grace", linus.email].map(isChecked)).toEqual([
      true,
      true,
      true,
    ]);

    // Linus was the only one not free at half past.
    toggle(linus.email);

    expect(isChecked(linus.email)).toBe(false);
    expect(legendText()).toEqual(["You", "Grace", linus.email]);
    const both = getCell(table, `${halfPastNine}, free: You, Grace`);
    expect(levelOf(both)).toBe("5");
    expect(levelOf(getCell(table, `${TEN}, free: Grace`))).toBe("2");

    toggle("You", "Grace");

    getCell(table, `${NINE}, nobody free`);
    const levels = within(table).getAllByRole("cell").map(levelOf);
    expect(new Set(levels)).toEqual(new Set(["0"]));

    // The name works as well as the box.
    fireEvent.click(
      within(screen.getByRole("list", { name: "Legend" })).getByText("Grace")
    );

    expect(isChecked("Grace")).toBe(true);
    expect(levelOf(getCell(table, `${TEN}, free: Grace`))).toBe("5");
  });

  it("lists names rather than everyone once somebody with no times is unchecked", async () => {
    times[grace.id] = async () => [];
    openApp(EVERYONE);
    const table = await findTable();

    toggle(`Grace${NO_TIMES}`);

    expect(levelOf(getCell(table, `${NINE}, free: You, ${linus.email}`))).toBe(
      "5"
    );
  });

  it("keeps the choice of people from one page of days to another, without asking for times again", async () => {
    times[grace.id] = async () => [
      block("09:00", "10:00"),
      block("09:00", "10:00", "2027-01-16"),
    ];
    openApp(EVERYONE);
    await findTable();
    api("availabilityBlock.list").mockClear();

    toggle("Grace");
    fireEvent.click(arrow("Next days"));

    getCell(await findTable(), "Sat 16/01, 09:00 to 09:15, nobody free");
    expect(isChecked("Grace")).toBe(false);

    fireEvent.click(arrow("Previous days"));

    getCell(await findTable(), `${NINE}, free: You, ${linus.email}`);
    expect(api("availabilityBlock.list")).not.toHaveBeenCalled();
  });

  it("counts somebody who has marked times only on another day as not free", async () => {
    // On the event's second page of days, so not on show.
    times[linus.id] = async () => [block("09:00", "10:00", "2027-01-16")];
    openApp(EVERYONE);
    const table = await findTable();

    expect(levelOf(getCell(table, `${NINE}, free: You, Grace`))).toBe("3");
    expect(everyoneFreeCells(table)).toEqual([]);
    expect(legendText()).toEqual(["You", "Grace", linus.email]);
  });

  it("shades nothing when nobody has marked any times", async () => {
    for (const { id } of [ada, grace, linus]) {
      times[id] = async () => [];
    }
    openApp(EVERYONE);
    const table = await findTable();

    expect(levelOf(getCell(table, `${NINE}, nobody free`))).toBe("0");
    expect(everyoneFreeCells(table)).toEqual([]);
    expect(legendText()).toEqual([
      `You${NO_TIMES}`,
      `Grace${NO_TIMES}`,
      `${linus.email}${NO_TIMES}`,
    ]);
  });

  it("shows no table until every member's times have arrived", async () => {
    const answer = Promise.withResolvers<object[]>();
    times[linus.id] = () => answer.promise;
    const { queryClient } = openApp(EVERYONE);

    // Everything but Linus's times is in.
    await waitFor(() => {
      for (const { id } of [ada, grace, linus]) {
        expect(api("availabilityBlock.list")).toHaveBeenCalledWith({
          eventId: EVENT.id,
          owner: { memberId: id },
        });
      }
      expect(queryClient.isFetching()).toBe(1);
    });
    await screen.findByRole("status", { name: LOADING });
    expect(screen.queryByRole("table")).toBeNull();

    answer.resolve([block("09:00", "09:30")]);

    getCell(await findTable(), `${NINE}, everyone free`);
    expect(screen.queryByRole("status", { name: LOADING })).toBeNull();
  });

  it("shows no table when somebody's times fail to load, and asks for those again on Try again", async () => {
    times[grace.id] = () =>
      Promise.reject(refusal("INTERNAL_SERVER_ERROR", "[availability] Down"));
    openApp(EVERYONE);

    within(await screen.findByRole("alert")).getByText(FAILED);
    expect(screen.queryByRole("table")).toBeNull();

    times[grace.id] = async () => [block("09:00", "09:30")];
    api("availabilityBlock.list").mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    getCell(await findTable(), `${NINE}, everyone free`);
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(api("availabilityBlock.list").mock.calls).toEqual([
      [{ eventId: EVENT.id, owner: { memberId: grace.id } }],
    ]);
  });

  it("moves a page of days at a time between the event's first and last, keeping all hours on show", async () => {
    api("event.get").mockResolvedValue({ ...EVENT, endsOn: "2027-01-17" });
    times[ada.id] = async () => [block("14:00", "15:00", "2027-01-17")];
    openApp(EVERYONE);
    getCell(await findTable(), "Fri 15/01, 14:00 to 14:15, nobody free");
    screen.getByText("January 2027");
    expect(isDisabled(arrow("Previous days"))).toBe(true);
    expect(isDisabled(arrow("Next days"))).toBe(false);

    fireEvent.click(screen.getByRole("switch", { name: "Show all hours" }));
    getCell(await findTable(), "Sat 09/01, 00:00 to 00:15, nobody free");
    api("availabilityBlock.list").mockClear();
    fireEvent.click(arrow("Next days"));

    const table = await findTable();
    getCell(table, "Sun 17/01, 14:00 to 14:15, free: You");
    getCell(table, "Sun 17/01, 00:00 to 00:15, nobody free");
    expect(isDisabled(arrow("Next days"))).toBe(true);

    fireEvent.click(arrow("Previous days"));

    getCell(await findTable(), `${NINE}, free: Grace, ${linus.email}`);
    expect(api("availabilityBlock.list")).not.toHaveBeenCalled();
  });

  it("opens on the days with today in the event's time zone, with no last page when the event has no end", async () => {
    // Already Saturday the 16th, the second page's first day, in Singapore.
    vi.setSystemTime(new Date("2027-01-15T17:00:00Z"));
    api("event.get").mockResolvedValue({ ...EVENT, endsOn: null });
    openApp(EVERYONE);

    getCell(await findTable(), "Sat 16/01, 09:00 to 09:15, nobody free");
    expect(isDisabled(arrow("Previous days"))).toBe(false);
    expect(isDisabled(arrow("Next days"))).toBe(false);
  });

  it("opens on the first days once the event is over", async () => {
    vi.setSystemTime(new Date("2027-02-10T01:00:00Z"));
    openApp(EVERYONE);

    getCell(await findTable(), `${NINE}, everyone free`);
    expect(isDisabled(arrow("Previous days"))).toBe(true);
  });

  it("opens a phone at today, and moves to the next days on a swipe", async () => {
    stubPhone();
    // Already Monday the 18th in Singapore.
    vi.setSystemTime(new Date("2027-01-17T17:00:00Z"));
    openApp(EVERYONE);
    const table = await findTable();

    const shown = within(screen.getByRole("group", { name: "Days" }))
      .getAllByRole("button", { current: true })
      .map((day) => day.getAttribute("aria-label"));
    expect(shown).toEqual(["Show Mon 18/01", "Show Tue 19/01"]);

    swipe(getCell(table, "Mon 18/01, 09:00 to 09:15, nobody free"), -150);

    getCell(await findTable(), "Sat 23/01, 09:00 to 09:15, nobody free");
  });

  it("lets nobody change the times, not even an organiser", async () => {
    openApp(EVERYONE);
    const table = await findTable();

    expect(within(table).queryAllByRole("button")).toEqual([]);
    expect(
      screen.queryByRole("button", { name: "Save availability" })
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Discard changes" })
    ).toBeNull();
  });

  it("shows the times the viewer has just saved", async () => {
    api("availabilityBlock.set").mockImplementation(
      ({ blocks }: { blocks: object[] }) => {
        times[ada.id] = async () => blocks;

        return Promise.resolve();
      }
    );
    openApp(ADDRESS);
    fireEvent.click(await ownCell(TEN));
    fireEvent.click(screen.getByRole("button", { name: "Save availability" }));
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalled();
    });

    await openTab("Everyone");

    getCell(await findTable(), `${TEN}, free: You, Grace`);
  });

  it("says there are no other members when the viewer is the only one", async () => {
    api("eventMember.list").mockResolvedValue([ada]);
    openApp(ADDRESS);

    await openTab("Everyone");

    await screen.findByText("There are no other members yet.");
    expect(screen.queryByRole("table")).toBeNull();
  });

  describe("with unsaved changes to your own", () => {
    const leaveWithChanges = async () => {
      const { router } = openApp(ADDRESS);
      await tab("Everyone");
      fireEvent.click(await ownCell(TEN));
      await openTab("Everyone");
      await screen.findByRole("alertdialog", { name: "Leave without saving?" });

      return router;
    };
    const answer = async (name: string) => {
      fireEvent.click(screen.getByRole("button", { name }));
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
    };

    it("stays with the marks intact on Keep editing", async () => {
      const router = await leaveWithChanges();

      await answer("Keep editing");

      screen.getByRole("tab", { name: "Yours", selected: true });
      expect((await ownCell(TEN)).getAttribute("aria-pressed")).toBe("true");
      expect(router.state.location.href).toBe(ADDRESS);
    });

    it("switches tab and drops the marks on Leave without saving", async () => {
      await leaveWithChanges();

      await answer("Leave without saving");
      await findTable();
      await openTab("Yours");
      await screen.findByRole("table", { name: "Your availability" });

      expect((await ownCell(TEN)).getAttribute("aria-pressed")).toBe("false");
      expect(api("availabilityBlock.set")).not.toHaveBeenCalled();
    });
  });
});
