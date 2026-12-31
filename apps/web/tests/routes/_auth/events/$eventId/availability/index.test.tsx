import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";

import { api, refusal, resetApi } from "../../../../../api-fake";
import { isDisabled } from "../../../../../is-disabled";
import { openApp } from "../../../../../open-app";
import { signedInAs } from "../../../../../session-at-navigation";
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
const TEN = "Sat 09/01, 10:00 to 10:30";
const FAILED =
  "We couldn't load this availability. Check your connection and try again.";
const FIRST_DAY = "Sat 09/01";
const LOADING = "Loading availability";
const HAVE_MARKED = /have marked times/u;
const SUMMARY = /^Everyone/u;
const TICKED = /^Everyone, .*, free$/u;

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
const rowOf = (table: HTMLElement, who: RegExp | string): HTMLElement => {
  const row = within(table)
    .getAllByRole("row")
    .find(
      (each) => within(each).queryByRole("rowheader", { name: who }) !== null
    );

  if (row === undefined) {
    throw new Error(`No row for ${who}`);
  }

  return row;
};
const getCell = (table: HTMLElement, name: string) =>
  within(table).getByRole("cell", { name });
const hasTick = (cell: HTMLElement) => cell.querySelector("svg") !== null;
const dayButton = (name: "Next day" | "Previous day") =>
  screen.getByRole("button", { name });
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
    // Free for only half of the cell from 09:30.
    [linus.id]: async () => [block("09:00", "09:45")],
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
});

describe("everyone's availability", () => {
  it("shows a row for each person, and ticks only the times everyone is free", async () => {
    const { router } = openApp(ADDRESS);

    await openTab("Everyone");
    const table = await findTable();

    expect(router.state.location.search).toEqual({ view: "members" });
    const people = within(table)
      .getAllByRole("rowheader")
      .map((header) => header.textContent);
    expect(people).toEqual(["Everyone", "You", "Grace", linus.email]);

    getCell(table, "You, 09:30 to 10:00, free");
    getCell(table, "You, 10:00 to 10:30, not free");
    getCell(table, "Grace, 10:00 to 10:30, free");
    getCell(table, "Grace, 10:30 to 11:00, not free");
    getCell(table, `${linus.email}, 09:00 to 09:30, free`);
    getCell(table, `${linus.email}, 09:30 to 10:00, not free`);

    expect(hasTick(getCell(table, "Everyone, 09:00 to 09:30, free"))).toBe(
      true
    );
    expect(hasTick(getCell(table, "Everyone, 09:30 to 10:00, not free"))).toBe(
      false
    );
    expect(within(table).getAllByRole("cell", { name: TICKED })).toHaveLength(
      1
    );
  });

  it("leaves out of the ticks somebody who has marked no times at all", async () => {
    times[linus.id] = async () => [];
    openApp(EVERYONE);
    const table = await findTable();

    const [only, ...rest] = within(rowOf(table, linus.email)).getAllByRole(
      "cell"
    );
    expect(only?.textContent).toBe("No availability marked");
    expect(rest).toEqual([]);

    getCell(table, "Everyone, 09:00 to 09:30, free");
    getCell(table, "Everyone, 09:30 to 10:00, free");
    getCell(table, "Everyone, 10:00 to 10:30, not free");
    within(rowOf(table, SUMMARY)).getByText("2 of 3 have marked times");
  });

  it("counts somebody who has marked times only on another day as not free", async () => {
    times[linus.id] = async () => [block("09:00", "10:00", "2027-01-10")];
    openApp(EVERYONE);
    const table = await findTable();

    getCell(table, `${linus.email}, 09:00 to 09:30, not free`);
    expect(within(table).queryAllByRole("cell", { name: TICKED })).toEqual([]);
    expect(within(table).queryByText(HAVE_MARKED)).toBeNull();
  });

  it("ticks nothing when nobody has marked any times", async () => {
    for (const { id } of [ada, grace, linus]) {
      times[id] = async () => [];
    }
    openApp(EVERYONE);
    const table = await findTable();

    getCell(table, "Everyone, 09:00 to 09:30, not free");
    expect(within(table).queryAllByRole("cell", { name: TICKED })).toEqual([]);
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

    getCell(await findTable(), "Everyone, 09:00 to 09:30, free");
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

    getCell(await findTable(), "Everyone, 09:00 to 09:30, free");
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(api("availabilityBlock.list").mock.calls).toEqual([
      [{ eventId: EVENT.id, owner: { memberId: grace.id } }],
    ]);
  });

  it("moves a day at a time between the event's first and last, keeping all hours on show", async () => {
    api("event.get").mockResolvedValue({ ...EVENT, endsOn: "2027-01-10" });
    times[ada.id] = async () => [block("14:00", "15:00", "2027-01-10")];
    openApp(EVERYONE);
    await findTable();
    screen.getByText(FIRST_DAY);
    expect(isDisabled(dayButton("Previous day"))).toBe(true);
    expect(isDisabled(dayButton("Next day"))).toBe(false);
    getCell(await findTable(), "You, 14:00 to 14:30, not free");

    fireEvent.click(screen.getByRole("switch", { name: "Show all hours" }));
    getCell(await findTable(), "You, 00:00 to 00:30, not free");
    api("availabilityBlock.list").mockClear();
    fireEvent.click(dayButton("Next day"));

    await screen.findByText("Sun 10/01");
    const table = await findTable();
    getCell(table, "You, 14:00 to 14:30, free");
    getCell(table, "You, 00:00 to 00:30, not free");
    expect(isDisabled(dayButton("Next day"))).toBe(true);

    fireEvent.click(dayButton("Previous day"));

    await screen.findByText(FIRST_DAY);
    getCell(await findTable(), "You, 14:00 to 14:30, not free");
    expect(api("availabilityBlock.list")).not.toHaveBeenCalled();
  });

  it("opens on today in the event's time zone, with no last day when the event has none", async () => {
    // Already Monday the 11th in Singapore.
    vi.setSystemTime(new Date("2027-01-10T17:00:00Z"));
    api("event.get").mockResolvedValue({ ...EVENT, endsOn: null });
    openApp(EVERYONE);
    await findTable();

    screen.getByText("Mon 11/01");
    expect(isDisabled(dayButton("Previous day"))).toBe(false);
    expect(isDisabled(dayButton("Next day"))).toBe(false);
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

    getCell(await findTable(), "You, 10:00 to 10:30, free");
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

      screen.getByRole("tab", { name: "Your availability", selected: true });
      expect((await ownCell(TEN)).getAttribute("aria-pressed")).toBe("true");
      expect(router.state.location.href).toBe(ADDRESS);
    });

    it("switches tab and drops the marks on Leave without saving", async () => {
      await leaveWithChanges();

      await answer("Leave without saving");
      await findTable();
      await openTab("Your availability");

      expect((await ownCell(TEN)).getAttribute("aria-pressed")).toBe("false");
      expect(api("availabilityBlock.set")).not.toHaveBeenCalled();
    });
  });
});
