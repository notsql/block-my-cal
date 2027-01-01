import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zoneName } from "@/lib/zone-name";
import { api, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  motivation,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import { follows } from "../../../../../../components/booking/question-queries";
import { visibleText } from "../../../../../../visible-text";
import { dragOnto, stubFinePointer } from "./drag";
import {
  block,
  button,
  field,
  labels,
  openForm,
  press,
  TIMES,
  view,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

// The viewer's own zone, which is not the event's unless a test says so.
const { viewer } = vi.hoisted(() => ({
  viewer: { timeZone: "America/New_York" },
}));

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => viewer.timeZone,
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const FORM = [view(studentNumber()), view(aboutYou()), view(motivation())];
const EXAMPLE =
  "Example times in Singapore Standard Time. Guests pick from the times your teams are free.";
const DATE = /\d+/u;
const PAGING = /next|previous|today/iu;

// The guest's calendar, which cannot be used here and is not read out.
const calendar = () =>
  within(block(TIMES)).getByRole("table", {
    hidden: true,
    name: "Times you can meet",
  });

const cells = () => [
  ...calendar().querySelectorAll<HTMLElement>("[data-col][data-row]"),
];

const freeCells = () =>
  cells().filter((cell) => cell.getAttribute("aria-disabled") !== "true");

describe("the times guests pick, on the Form tab", () => {
  beforeEach(() => {
    viewer.timeZone = "America/New_York";
    resetApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["with questions", FORM],
    ["without any", []],
  ])("come last on a form %s", async (_case, items) => {
    await openForm(items);

    const times = block(TIMES);
    expect(screen.getAllByRole("region").at(-1)).toBe(times);
    expect(follows(button("Add section"), times)).toBe(true);
    within(times).getByRole("heading", { level: 3, name: TIMES });
    for (const text of ["Always asked", EXAMPLE]) {
      const shown = within(times).getByText(text);
      expect(shown.closest("[inert], [aria-hidden=true]")).toBeNull();
    }
  });

  it("name the event's own time zone", async () => {
    await openForm(FORM, { timeZone: "Europe/London" });

    within(block(TIMES)).getByText(
      `Example times in ${zoneName("Europe/London")}. Guests pick from the times your teams are free.`
    );
  });

  it("name no time zone to somebody already in it", async () => {
    viewer.timeZone = "Asia/Singapore";
    await openForm(FORM);

    within(block(TIMES)).getByText(
      "Example times. Guests pick from the times your teams are free."
    );
  });

  it("stay last while a section is being added", async () => {
    await openForm(FORM);
    press("Add section");

    expect(follows(field("Section title"), block(TIMES))).toBe(true);
  });

  it("show the guest's calendar, out of reach", async () => {
    await openForm(FORM);
    const times = block(TIMES);

    const picture = calendar().closest<HTMLElement>("[inert]");
    expect(picture?.getAttribute("aria-hidden")).toBe("true");
    for (const meaning of ["Can book", "Picked", "Unavailable"]) {
      expect(picture?.contains(within(times).getByText(meaning))).toBe(true);
    }
    // No Edit button, menu or drag handle, and nothing else to press.
    expect(within(times).queryAllByRole("button")).toEqual([]);
    for (const control of times.querySelectorAll(
      "a, button, input, [tabindex], [draggable=true]"
    )) {
      expect(picture?.contains(control)).toBe(true);
    }
    expect(
      within(times).queryAllByRole("button", { hidden: true, name: PAGING })
    ).toEqual([]);
  });

  it("are examples on the event's own first days", async () => {
    await openForm(FORM, { endsOn: "2027-01-11", startsOn: "2027-01-09" });

    const [, ...days] = within(calendar()).getAllByRole("columnheader", {
      hidden: true,
    });
    expect(days).toHaveLength(3);
    expect(days.map((day) => Number(DATE.exec(visibleText(day))?.[0]))).toEqual(
      [9, 10, 11]
    );
  });

  it.each([5, 30, 45, 480])(
    "show free times every day for slots of %i minutes",
    async (slotMinutes) => {
      await openForm(FORM, { slotMinutes });

      const freeDays = new Set(freeCells().map(({ dataset }) => dataset.col));
      expect(freeDays.size).toBe(5);
    }
  );

  it.each([30, 45, 480])(
    "show one or two interviews of %i minutes as picked, in cells of 15",
    async (slotMinutes) => {
      await openForm(FORM, { slotMinutes });

      const picked = freeCells().filter(
        (cell) => cell.getAttribute("aria-pressed") === "true"
      );
      expect([1, 2]).toContain((picked.length * 15) / slotMinutes);
    }
  );

  it("ask nothing of the API", async () => {
    await openForm(FORM);

    block(TIMES);
    for (const procedure of [
      "event.getPublic",
      "guestSlot.listTimes",
      "guestBooking.submit",
    ]) {
      expect(api(procedure)).not.toHaveBeenCalled();
    }
  });

  it.each(["Student number", "About you"])(
    "take nothing dropped on them (%s)",
    async (label) => {
      stubFinePointer();
      await openForm(FORM);
      const before = labels();

      dragOnto(label, block(TIMES));

      expect(labels()).toEqual(before);
      expect(api("form.move")).not.toHaveBeenCalled();
    }
  );
});
