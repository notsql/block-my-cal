import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";

import { api, refusal, resetApi } from "../../../../../api-fake";
import { click } from "../../../../../click";
import { openApp } from "../../../../../open-app";
import {
  openSelect,
  pickSelectOption,
} from "../../../../../pick-select-option";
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
const NINE = "Sat 09/01, 09:00 to 09:30";
const TEN = "Sat 09/01, 10:00 to 10:30";
const FAILED =
  "We couldn't load this availability. Check your connection and try again.";
const NONE_MARKED = /hasn't marked any availability/u;

// Asia/Singapore, the event's zone, runs 8 hours ahead of UTC all year.
const block = (from: string, to: string) => ({
  startsAt: new Date(`2027-01-09T${from}:00+08:00`),
  endsAt: new Date(`2027-01-09T${to}:00+08:00`),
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
const tableOf = async (who: string) =>
  await screen.findByRole("table", { name: `Availability for ${who}` });
const ownCell = async (name: string) =>
  await screen.findByRole("button", { name });

beforeEach(() => {
  resetApi();
  const session = signedInAs(ada.email);
  vi.mocked(authClient.getSession).mockReset().mockResolvedValue(session);
  vi.mocked(authClient.useSession)
    .mockReset()
    .mockReturnValue({ ...(session as object), isPending: false } as never);

  times = {
    [ada.id]: async () => [],
    [grace.id]: async () => [block("09:00", "10:00")],
    [linus.id]: async () => [block("10:00", "11:00")],
  };
  api("event.get").mockResolvedValue(EVENT);
  api("eventMember.list").mockResolvedValue([ada, grace, linus]);
  api("availabilityBlock.list").mockImplementation(
    async ({ owner }: { owner: { memberId: string } }) =>
      await times[owner.memberId]?.()
  );
});

describe("other members' availability", () => {
  it("shows the times of the member picked, and keeps the choice in the URL", async () => {
    const answer = Promise.withResolvers<object[]>();
    times[linus.id] = () => answer.promise;
    const { router } = openApp(ADDRESS);
    const tabs = await screen.findByRole("tablist", {
      name: "Whose availability",
    });
    within(tabs).getByRole("tab", {
      name: "Your availability",
      selected: true,
    });
    const visited = router.history.length;

    await openTab("Other members");

    const graces = within(await tableOf("Grace"));
    graces.getByRole("cell", { name: `${NINE}, free` });
    graces.getByRole("cell", { name: `${TEN}, not free` });
    graces.getByText("09:00 – 10:00");
    expect(router.state.location.search).toMatchObject({ view: "members" });

    const options = within(await openSelect("Member")).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Grace",
      linus.email,
    ]);
    const linusOption = screen.getByRole("option", { name: linus.email });
    fireEvent.pointerDown(linusOption);
    fireEvent.click(linusOption);

    // Grace's times must not stand in for the ones on their way.
    await screen.findByRole("status", { name: "Loading availability" });
    expect(screen.queryByRole("table")).toBeNull();

    answer.resolve([block("10:00", "11:00")]);

    const linuss = within(await tableOf(linus.email));
    linuss.getByRole("cell", { name: `${NINE}, not free` });
    linuss.getByRole("cell", { name: `${TEN}, free` });
    expect(router.state.location.search).toEqual({
      member: linus.id,
      view: "members",
    });

    await openTab("Your availability");

    await screen.findByRole("table", { name: "Your availability" });
    expect(router.state.location.href).toBe(ADDRESS);
    expect(router.history.length).toBe(visited);
  });

  it.each([
    { link: "a member's id", member: linus.id, shows: linus.email },
    { link: "an unknown id", member: "mem_unknown", shows: "Grace" },
    { link: "the viewer's own id", member: ada.id, shows: "Grace" },
  ])("opens on $shows from a link with $link", async ({ member, shows }) => {
    openApp(`${ADDRESS}?view=members&member=${member}`);

    await tableOf(shows);

    await screen.findByRole("tab", { name: "Other members", selected: true });
  });

  it("lets nobody change the times, not even an organiser", async () => {
    openApp(`${ADDRESS}?view=members&member=${grace.id}`);
    const table = within(await tableOf("Grace"));

    expect(table.queryAllByRole("button")).toEqual([]);
    expect(
      screen.queryByRole("button", { name: "Save availability" })
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Discard changes" })
    ).toBeNull();

    const free = table.getByRole("cell", { name: `${NINE}, free` });
    const notFree = table.getByRole("cell", { name: `${TEN}, not free` });
    const touch = { button: 0, isPrimary: true, pointerType: "touch" };

    for (const cell of [free, notFree]) {
      click(cell);
      fireEvent.pointerDown(cell, touch);
      fireEvent.pointerUp(cell, touch);
      fireEvent.click(cell, { detail: 1 });
      fireEvent.keyDown(cell, { key: "Enter" });
      fireEvent.keyDown(cell, { key: " " });
    }
    const mouse = {
      button: 0,
      buttons: 1,
      isPrimary: true,
      pointerType: "mouse",
    };
    fireEvent.pointerDown(free, mouse);
    fireEvent.pointerEnter(notFree, mouse);
    fireEvent.pointerUp(notFree, mouse);

    table.getByRole("cell", { name: `${NINE}, free` });
    table.getByRole("cell", { name: `${TEN}, not free` });
    expect(api("availabilityBlock.set")).not.toHaveBeenCalled();
  });

  it("says so when the member has marked no times", async () => {
    times[linus.id] = async () => [];
    openApp(`${ADDRESS}?view=members&member=${linus.id}`);

    await screen.findByText(
      `${linus.email} hasn't marked any availability yet.`
    );

    expect(screen.queryByRole("table")).toBeNull();
    screen.getByRole("combobox", { name: "Member" });
  });

  it("says the times failed to load, not that there are none, and lets another member be picked", async () => {
    times[grace.id] = () =>
      Promise.reject(refusal("INTERNAL_SERVER_ERROR", "[availability] Down"));
    openApp(`${ADDRESS}?view=members&member=${grace.id}`);

    const alert = await screen.findByRole("alert");
    within(alert).getByText(FAILED);
    expect(screen.queryByText(NONE_MARKED)).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();

    await pickSelectOption("Member", linus.email);

    await tableOf(linus.email);
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("says there are no other members when the viewer is the only one", async () => {
    api("eventMember.list").mockResolvedValue([ada]);
    openApp(ADDRESS);

    await openTab("Other members");

    await screen.findByText("There are no other members yet.");
    expect(screen.queryByRole("combobox", { name: "Member" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  describe("with unsaved changes to your own", () => {
    const leaveWithChanges = async () => {
      const { router } = openApp(ADDRESS);
      await tab("Other members");
      fireEvent.click(await ownCell(TEN));
      await openTab("Other members");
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
      await tableOf("Grace");
      await openTab("Your availability");

      expect((await ownCell(TEN)).getAttribute("aria-pressed")).toBe("false");
      expect(api("availabilityBlock.set")).not.toHaveBeenCalled();
    });
  });
});
