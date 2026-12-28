import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  driver,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import { follows } from "../../../../../../components/booking/question-queries";
import {
  block,
  button,
  DETAILS,
  EDIT_NAME,
  openForm,
  press,
  view,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const NAME = "Robotics Society Recruitment";
const MESSAGE = "Welcome!\nBring your student card.";
const EMAIL_NOTE =
  "We email you a link to your booking, so you can change it later.";
const FORM = [view(studentNumber()), view(aboutYou()), view(driver())];

const title = () => screen.getByRole("heading", { level: 3, name: NAME });

const cardOf = (element: HTMLElement) => element.closest("[data-slot=card]");

describe("the guest's first step, at the top of the Form tab", () => {
  beforeEach(() => {
    resetApi();
  });

  it("starts with the event's name, which can be edited", async () => {
    await openForm(FORM);

    expect(title().closest("button, [inert]")).toBeNull();
    button(EDIT_NAME);
  });

  it.each([
    ["the message", MESSAGE, () => block("Event description")],
    ["a way to add one", "", () => button("Add event description")],
  ])(
    "goes on with %s, then the guest's details, all in one card",
    async (_case, formMessage, message) => {
      await openForm(FORM, { formMessage });

      const details = block(DETAILS);
      const card = cardOf(title());
      expect(card).not.toBeNull();
      expect(follows(title(), message())).toBe(true);
      expect(follows(message(), details)).toBe(true);
      for (const part of [
        message(),
        within(details).getByRole("heading", { level: 3, name: DETAILS }),
        button("Edit Student number"),
        button("Add question to Your details"),
      ]) {
        expect(cardOf(part)).toBe(card);
      }
      expect(cardOf(button("Edit About you"))).not.toBe(card);
    }
  );

  it("keeps the message in that card while it is edited", async () => {
    await openForm(FORM, { formMessage: MESSAGE });

    press("Edit event description");

    const input = screen.getByRole("textbox", { name: "Event description" });
    expect(cardOf(input)).toBe(cardOf(title()));
    expect(follows(title(), input)).toBe(true);
  });

  it("tells guests what their email is for, above their name and email", async () => {
    await openForm(FORM);

    const details = within(block(DETAILS));
    const note = details.getByText(EMAIL_NOTE);
    const [name, email] = ["Name", "Email"].map((label) =>
      details.getByRole("textbox", { name: (text) => text.startsWith(label) })
    ) as [HTMLElement, HTMLElement];
    expect(follows(note, name)).toBe(true);
    expect(follows(name, email)).toBe(true);
    expect(follows(email, button("Edit Student number"))).toBe(true);
  });

  it("holds only the questions in the guest's details", async () => {
    await openForm(FORM, { formMessage: MESSAGE });

    const details = block(DETAILS);
    expect(details.contains(title())).toBe(false);
    expect(within(details).getAllByRole("heading")).toHaveLength(1);
    expect(details.contains(button(EDIT_NAME))).toBe(false);
    expect(details.contains(button("Edit event description"))).toBe(false);
    expect(details.contains(button("Edit Student number"))).toBe(true);
  });
});
