import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetApi } from "../../../../../../api-fake";
import { studentNumber } from "../../../../../../components/booking/form-fixture";
import {
  button,
  EVENT_ID,
  field,
  openActions,
  openForm,
  press,
  view,
  waitForFocus,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const NAME = "Import questions";
const ANY_IMPORT = /import/iu;
const IMPORT = `/events/${EVENT_ID}/form/import`;

describe("the way to import questions", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each(["organiser", "host"] as const)(
    "is a menu of places on the Form tab for an %s",
    async (role) => {
      await openForm([view(studentNumber())], { role });
      expect(screen.queryByRole("link", { name: ANY_IMPORT })).toBeNull();

      const menu = await openActions(NAME);

      const items = within(menu).getAllByRole("menuitem");
      expect(
        items.map((item) => [item.textContent, item.getAttribute("href")])
      ).toEqual([
        ["Google Forms", IMPORT],
        ["Microsoft Forms", `${IMPORT}/microsoft`],
      ]);
    }
  );

  it("is there only while Add section is", async () => {
    await openForm([]);
    button(NAME);

    press("Add section");
    await waitForFocus(() => field("Section title"));
    expect(screen.queryByRole("button", { name: NAME })).toBeNull();

    press("Cancel");
    await waitForFocus(() => button("Add section"));
    button(NAME);
  });
});
