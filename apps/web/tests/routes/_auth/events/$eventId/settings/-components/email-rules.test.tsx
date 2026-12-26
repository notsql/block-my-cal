import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsForm } from "@/routes/_auth/events/$eventId/settings/-components/settings-form";

import { api, resetApi } from "../../../../../../api-fake";
import {
  descriptions,
  follows,
} from "../../../../../../components/booking/question-queries";
import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const HELP =
  "One per line: an address like name@example.com, or a whole domain like @example.com. Leave empty to let anyone book. People you invite can always book.";
const VERIFY_HELP = "Guests enter a code we email them before they book.";
const ALWAYS_ON = "Always on when you limit who can book.";
const INVITED_ONLY = /Only people I invite/u;
const ANYONE = /Anyone with the link/u;

const allowed = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Allowed emails" });

const verify = () => screen.getByRole("switch", { name: "Verify emails" });

const isOn = () => verify().getAttribute("aria-checked") === "true";

const isLocked = () =>
  verify().hasAttribute("disabled") ||
  verify().getAttribute("aria-disabled") === "true" ||
  verify().hasAttribute("data-disabled");

const typeAllowed = (value: string) => {
  fireEvent.change(allowed(), { target: { value } });
};

const save = () => {
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
};

const renderSettings = async (
  overrides: Parameters<typeof eventFixture>[0] = {}
) => {
  renderWithRouter(
    <SettingsForm event={eventFixture(overrides)} page="booking" />
  );
  await screen.findByRole("button", { name: "Save changes" });
  // Booking is a page of its own, without the event's name.
  expect(screen.queryByRole("textbox", { name: "Event name" })).toBeNull();
};

const savedSettings = async () => {
  await waitFor(() => {
    expect(api("event.update")).toHaveBeenCalled();
  });

  return api("event.update").mock.lastCall?.[0];
};

describe("who can book, by email", () => {
  beforeEach(() => {
    resetApi();
  });

  it("is set right after who can book", async () => {
    await renderSettings();

    expect(allowed().tagName).toBe("TEXTAREA");
    screen.getByText(HELP);
    screen.getByText(VERIFY_HELP);
    const inOrder = [
      screen.getByRole("radio", { name: INVITED_ONLY }),
      allowed(),
      verify(),
      screen.getByText("When meetings are drafted"),
    ];
    expect(
      inOrder.every((element, index) => {
        const before = inOrder[index - 1];

        return before === undefined || follows(before, element);
      })
    ).toBe(true);
  });

  it("is only for events open to anyone", async () => {
    await renderSettings({ access: "invite_only" });
    expect(
      screen.queryByRole("textbox", { name: "Allowed emails" })
    ).toBeNull();
    expect(screen.queryByRole("switch", { name: "Verify emails" })).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: ANYONE }));

    await screen.findByRole("textbox", { name: "Allowed emails" });
    verify();
  });

  it("shows the list saved, one per line", async () => {
    await renderSettings({
      allowedEmails: ["ada@example.com", "@nus.edu.sg"],
      verifyEmail: true,
    });

    expect(allowed().value).toBe("ada@example.com\n@nus.edu.sg");
  });

  it("saves the list tidied, however it is separated", async () => {
    await renderSettings();

    typeAllowed(
      "Ada@Example.com, @NUS.edu.sg;bob@example.com\n\n  ada@example.com eve@example.com\n"
    );
    save();

    expect(await savedSettings()).toMatchObject({
      allowedEmails: [
        "ada@example.com",
        "@nus.edu.sg",
        "bob@example.com",
        "eve@example.com",
      ],
    });
  });

  it("leaves what is typed exactly as it is", async () => {
    await renderSettings();
    const steps = [
      "Bob@example.com",
      "Bob@example.com,",
      "Bob@example.com, ",
      "Bob@example.com, ada",
      "Bob@example.com, ada\n\n",
      "Bob@example.com, ada\n\nBob@example.com ;",
    ];

    for (const step of steps) {
      typeAllowed(step);
      expect(allowed().value).toBe(step);
    }

    fireEvent.blur(allowed());
    expect(allowed().value).toBe(steps.at(-1));
  });

  it("names an entry that is neither an address nor a domain", async () => {
    await renderSettings();

    typeAllowed("ada@example.com\nnus.edu");
    save();

    await screen.findByText(
      'Check "nus.edu": use an address like name@example.com or a domain like @example.com'
    );
    expect(allowed().getAttribute("aria-invalid")).toBe("true");
    expect(api("event.update")).not.toHaveBeenCalled();

    typeAllowed("ada@example.com\n@nus.edu");
    save();
    expect(await savedSettings()).toMatchObject({
      allowedEmails: ["ada@example.com", "@nus.edu"],
    });
  });

  it("can ask for verified emails with no list", async () => {
    await renderSettings();
    expect(isOn()).toBe(false);
    expect(isLocked()).toBe(false);

    fireEvent.click(verify());
    save();

    expect(await savedSettings()).toMatchObject({
      allowedEmails: [],
      verifyEmail: true,
    });
  });

  it.each([true, false])(
    "always verifies while there is a list, then goes back to %s",
    async (chosen) => {
      await renderSettings({ verifyEmail: !chosen });
      fireEvent.click(verify());
      expect(isOn()).toBe(chosen);

      typeAllowed("@nus.edu.sg");

      await screen.findByText(ALWAYS_ON);
      expect(screen.queryByText(VERIFY_HELP)).toBeNull();
      expect(isOn()).toBe(true);
      expect(isLocked()).toBe(true);

      typeAllowed("");

      await screen.findByText(VERIFY_HELP);
      expect(screen.queryByText(ALWAYS_ON)).toBeNull();
      expect(isOn()).toBe(chosen);
      expect(isLocked()).toBe(false);
      typeAllowed(" \n");
      expect(isLocked()).toBe(false);
    }
  );

  it("can be discarded", async () => {
    await renderSettings({
      allowedEmails: ["ada@example.com"],
      verifyEmail: true,
    });
    typeAllowed("ada@example.com\nbob@example.com");

    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));

    await waitFor(() => {
      expect(allowed().value).toBe("ada@example.com");
    });
  });

  it("ties the help to the list", async () => {
    await renderSettings();

    expect(
      descriptions(allowed()).map(({ textContent }) => textContent)
    ).toContain(HELP);
  });
});
