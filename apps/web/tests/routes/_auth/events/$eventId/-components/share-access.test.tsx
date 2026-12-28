import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ShareDialog } from "@/routes/_auth/events/$eventId/-components/share-dialog";
import { SettingsForm } from "@/routes/_auth/events/$eventId/settings/-components/settings-form";

import { api, refusal, resetApi } from "../../../../../api-fake";
import { refusedLater } from "../../../../../cached-list";
import { isChecked } from "../../../../../components/booking/question-queries";
import { typeClosingTime } from "../../../../../components/event-settings/deadline-queries";
import { isDisabled } from "../../../../../is-disabled";
import {
  pickSelectOption,
  selectedOption,
} from "../../../../../pick-select-option";
import { renderWithRouter } from "../../../../../render-with-router";
import {
  allowedEmails,
  BEFORE_CLOSING,
  button,
  CHANGE_DATE,
  closeShare,
  EVENT,
  findView,
  MANAGE,
  openAllowedEmails,
  openClosingDate,
  openShare,
  pressSave,
  queryButton,
  renderShare,
  saves,
  sent,
  typeAllowedEmails,
} from "./share-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../api-fake")).apiFake
);

const WHO = "Who can book";
const ANYONE = "Anyone with the link";
const INVITED_ONLY = "Only people I invite";

const whoCanBook = () => screen.getByRole("combobox", { name: WHO });

const verify = () => screen.getByRole("switch", { name: "Verify emails" });

// Said in the dialog or in a toast.
const hasSaid = (text: string): boolean =>
  screen.queryByText(text) !== null ||
  vi.mocked(toast.error).mock.calls.some(([said]) => said === text);

describe("who can book, in Share", () => {
  beforeEach(() => {
    resetApi();
    vi.mocked(toast.error).mockReset();
    vi.mocked(toast.success).mockReset();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(BEFORE_CLOSING);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is an organiser's to change, while hosts are only told", async () => {
    const organiser = await renderShare();

    expect(await selectedOption(WHO)).toBe(ANYONE);
    button(MANAGE);
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(queryButton("Save")).toBeNull();
    organiser.unmount();

    await renderShare({ role: "host" });

    screen.getByText("Anyone with the link can book.");
    button("Copy link");
    button("Close bookings");
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(queryButton(MANAGE)).toBeNull();
    expect(queryButton(CHANGE_DATE)).toBeNull();
  });

  it("saves a choice at once, showing it before the server answers", async () => {
    const { holdNextSave, saved } = await renderShare();
    const answer = holdNextSave();

    await pickSelectOption(WHO, INVITED_ONLY);

    await waitFor(() => {
      expect(saves()).toEqual([sent({ access: "invite_only" })]);
    });
    expect(await selectedOption(WHO)).toBe(INVITED_ONLY);
    answer();
    await saved(1);
    expect(await selectedOption(WHO)).toBe(INVITED_ONLY);
    expect(queryButton(MANAGE)).toBeNull();
  });

  it("goes back to the last choice when the new one is refused, saying why", async () => {
    await renderShare();
    const server = refusedLater(
      refusal("NOT_FOUND", "[event] Event not found")
    );
    api("event.update").mockImplementationOnce(server.call);

    await pickSelectOption(WHO, INVITED_ONLY);
    await waitFor(() => {
      expect(saves()).toHaveLength(1);
    });
    expect(await selectedOption(WHO)).toBe(INVITED_ONLY);
    server.refuse();

    await waitFor(() => {
      expect(hasSaid("Event not found")).toBe(true);
    });
    await waitFor(async () => {
      expect(await selectedOption(WHO)).toBe(ANYONE);
    });
  });

  it.each([
    [[], false, "Any email address"],
    [[], true, "Any verified email address"],
    [["@example.com"], true, "Only @example.com"],
    [
      ["@example.com", "ada@example.com"],
      true,
      "Only @example.com and ada@example.com",
    ],
    [
      ["@example.com", "ada@example.com", "bob@example.com"],
      true,
      "Only @example.com, ada@example.com and 1 more",
    ],
    [
      [
        "@example.com",
        "ada@example.com",
        "bob@example.com",
        "cy@example.com",
        "di@example.com",
      ],
      true,
      "Only @example.com, ada@example.com and 3 more",
    ],
  ])(
    "sums up whose emails can book: %j, verified %s",
    async (emails, verifyEmail, summary) => {
      await renderShare({ allowedEmails: emails, verifyEmail });

      screen.getByText(summary);
    }
  );

  it("saves the allowed emails and verifying together, then returns to the overview", async () => {
    const { saved } = await renderShare({
      allowedEmails: [],
      verifyEmail: false,
    });
    await openAllowedEmails();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(isDisabled(button("Save"))).toBe(true);

    fireEvent.click(verify());
    typeAllowedEmails("@NUS.edu.sg, ada@example.com");
    await waitFor(() => {
      expect(isDisabled(verify())).toBe(true);
    });
    expect(isChecked(verify())).toBe(true);
    expect(saves()).toEqual([]);
    await pressSave();

    const overview = await findView("Share");
    await within(overview).findByText("Only @nus.edu.sg and ada@example.com");
    await saved(1);
    expect(saves()).toEqual([
      sent({
        allowedEmails: ["@nus.edu.sg", "ada@example.com"],
        verifyEmail: true,
      }),
    ]);
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Changes saved");
    await waitFor(() => {
      expect(document.activeElement).toBe(button(MANAGE));
    });
  });

  it("refuses an entry that is neither an address nor a domain", async () => {
    await renderShare();
    const view = await openAllowedEmails();

    typeAllowedEmails("nus.edu");
    await pressSave();

    await within(view).findByText(
      'Check "nus.edu": use an address like name@example.com or a domain like @example.com'
    );
    expect(saves()).toEqual([]);
  });

  it("drops unsaved edits when closed, and reopens on the overview", async () => {
    await renderShare();
    await openAllowedEmails();
    typeAllowedEmails("ada@example.com");

    await closeShare();
    const overview = await openShare();

    within(overview).getByText("Only @example.com");
    await openAllowedEmails();
    expect(allowedEmails().value).toBe("@example.com");
    expect(saves()).toEqual([]);
  });

  it("cannot save a view while a choice is being saved, then keeps that choice", async () => {
    const { holdNextSave, saved } = await renderShare();
    const answer = holdNextSave();
    await pickSelectOption(WHO, INVITED_ONLY);
    await waitFor(() => {
      expect(saves()).toHaveLength(1);
    });

    await openClosingDate();
    typeClosingTime("09:30");
    expect(isDisabled(button("Save"))).toBe(true);
    fireEvent.click(button("Save"));
    answer();
    await saved(1);
    await pressSave();
    await saved(2);

    expect(saves()).toEqual([
      sent({ access: "invite_only" }),
      sent({ access: "invite_only", bulkDeadline: "2027-01-20T09:30" }),
    ]);
  });

  it("cannot save a choice while a view is being saved, then keeps what it saved", async () => {
    const { holdNextSave, saved } = await renderShare();
    const answer = holdNextSave();
    await openClosingDate();
    typeClosingTime("09:30");
    await pressSave();
    await waitFor(() => {
      expect(saves()).toHaveLength(1);
    });

    await closeShare();
    await openShare();
    expect(isDisabled(whoCanBook())).toBe(true);
    answer();
    await saved(1);
    await waitFor(() => {
      expect(isDisabled(whoCanBook())).toBe(false);
    });
    await pickSelectOption(WHO, INVITED_ONLY);
    await saved(2);

    expect(saves()).toEqual([
      sent({ bulkDeadline: "2027-01-20T09:30" }),
      sent({ access: "invite_only", bulkDeadline: "2027-01-20T09:30" }),
    ]);
  });

  it("works its own controls over the Booking settings, not the page's", async () => {
    const event = { ...EVENT, allowedEmails: [], verifyEmail: false };
    renderWithRouter(
      <>
        <SettingsForm event={event} page="booking" />
        <ShareDialog event={event} />
      </>
    );
    await openShare();
    const view = await openAllowedEmails();
    const pageVerify = screen
      .getAllByRole("switch", { hidden: true, name: "Verify emails" })
      .find((control) => !view.contains(control));

    fireEvent.click(within(view).getByText("Verify emails"));

    await waitFor(() => {
      expect(isChecked(verify())).toBe(true);
    });
    expect(pageVerify?.getAttribute("aria-checked")).toBe("false");
    const repeatedIds = [...view.querySelectorAll("[id]")]
      .map(({ id }) => id)
      .filter((id) => document.querySelectorAll(`[id="${id}"]`).length > 1);
    expect(repeatedIds).toEqual([]);
  });
});
