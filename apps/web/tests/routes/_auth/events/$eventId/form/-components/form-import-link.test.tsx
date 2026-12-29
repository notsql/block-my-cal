import { act, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import { click } from "../../../../../../click";
import { studentNumber } from "../../../../../../components/booking/form-fixture";
import { waitForLoadedCode } from "../../../../../../loaded-code";
import {
  button,
  EVENT_ID,
  expectNothingSent,
  field,
  holdSave,
  openForm,
  press,
  settle,
  type,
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
const FORM_TAB = `/events/${EVENT_ID}/form`;
const ADDRESS = `${FORM_TAB}?import=link`;
const UNSAVED = "Leave without saving?";

const link = () => screen.getByRole("link", { name: NAME });

const findDialog = async () => {
  const dialog = await screen.findByRole("dialog", { name: NAME });
  await waitForLoadedCode();

  return dialog;
};

const linkField = () =>
  screen.getByRole<HTMLInputElement>("textbox", { name: "Form link" });

const waitForNoDialog = async () => {
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
};

describe("the way to import questions", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each(["organiser", "host"] as const)(
    "is a link on the Form tab for an %s",
    async (role) => {
      await openForm([view(studentNumber())], { role });

      expect(link().getAttribute("href")).toBe(ADDRESS);
      expect(screen.queryByRole("button", { name: NAME })).toBeNull();
    }
  );

  it("is there only while Add section is", async () => {
    await openForm([]);
    expect(link().getAttribute("href")).toBe(ADDRESS);

    press("Add section");
    await waitForFocus(() => field("Section title"));
    expect(screen.queryByRole("link", { name: NAME })).toBeNull();

    press("Cancel");
    await waitForFocus(() => button("Add section"));
    link();
  });

  it("opens a dialog over the form, which stays on the page", async () => {
    const { router } = await openForm([view(studentNumber())]);
    const behind = button("Edit Student number");

    click(link());

    const dialog = await findDialog();
    within(dialog).getByRole("heading", { level: 2, name: NAME });
    within(dialog).getByRole("button", { name: "Close" });
    expect(router.state.location.href).toBe(ADDRESS);
    expect(behind.isConnected).toBe(true);
  });

  it("closes with the browser's Back, and starts afresh when opened again", async () => {
    const { router } = await openForm([]);
    click(link());
    await findDialog();
    type("Form link", "https://forms.gle/AbC123xyZ9");

    act(() => {
      router.history.back();
    });

    await waitForNoDialog();
    expect(router.state.location.href).toBe(FORM_TAB);

    click(link());

    await findDialog();
    expect(linkField().value).toBe("");
  });

  describe("with a question open", () => {
    const openChanged = async (label: string) => {
      const page = await openForm([view(studentNumber())]);
      press("Edit Student number");
      type("Question", label);

      return page;
    };

    it("saves what changed first, then opens the dialog", async () => {
      const { items, router } = await openChanged("Matric number");
      const letThrough = holdSave("form.update");

      click(link());

      await waitFor(() => {
        expect(api("form.update")).toHaveBeenCalledOnce();
      });
      await settle();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(router.state.location.href).toBe(FORM_TAB);

      letThrough();

      await findDialog();
      expect(router.state.location.href).toBe(ADDRESS);
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(items()[0]?.label).toBe("Matric number");
      expect(api("form.update")).toHaveBeenCalledOnce();
    });

    it("asks when there is a problem, and stays on Keep editing", async () => {
      const { router } = await openChanged(" ");

      click(link());

      await screen.findByRole("alertdialog", { name: UNSAVED });
      expect(screen.queryByRole("dialog")).toBeNull();
      press("Keep editing");
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(router.state.location.href).toBe(FORM_TAB);
      expect(screen.queryByRole("dialog")).toBeNull();
      screen.getByText("Enter a question or title");
      expectNothingSent();

      type("Question", "Matric number");
      click(link());

      await findDialog();
    });

    it.each<[string, string, () => void]>([
      ["there is a problem", " ", () => undefined],
      [
        "the save fails",
        "Matric number",
        () =>
          api("form.update").mockRejectedValue(
            refusal("NOT_FOUND", "[form] Question not found")
          ),
      ],
    ])(
      "opens the dialog on leaving without saving when %s, and closes without asking again",
      async (_case, label, fail) => {
        const { items, router } = await openChanged(label);
        fail();
        click(link());
        await screen.findByRole("alertdialog", { name: UNSAVED });

        press("Leave without saving");

        const dialog = await findDialog();
        expect(router.state.location.href).toBe(ADDRESS);

        click(within(dialog).getByRole("button", { name: "Cancel" }));

        await waitForNoDialog();
        await settle();
        expect(router.state.location.href).toBe(FORM_TAB);
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(items()[0]?.label).toBe("Student number");
      }
    );
  });
});
