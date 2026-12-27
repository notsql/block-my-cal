import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetApi } from "../../../../../../api-fake";
import { studentNumber } from "../../../../../../components/booking/form-fixture";
import {
  button,
  EVENT_ID,
  field,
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

describe("the way to import questions", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each(["organiser", "host"] as const)(
    "is a link on the Form tab for an %s",
    async (role) => {
      await openForm([view(studentNumber())], { role });

      const link = screen.getByRole("link", { name: NAME });

      expect(link.getAttribute("href")).toBe(`/events/${EVENT_ID}/form/import`);
      expect(screen.queryByRole("button", { name: NAME })).toBeNull();
    }
  );

  it("is there only while Add section is", async () => {
    await openForm([]);
    screen.getByRole("link", { name: NAME });

    press("Add section");
    await waitForFocus(() => field("Section title"));
    expect(screen.queryByRole("link", { name: NAME })).toBeNull();

    press("Cancel");
    await waitForFocus(() => button("Add section"));
    screen.getByRole("link", { name: NAME });
  });
});
