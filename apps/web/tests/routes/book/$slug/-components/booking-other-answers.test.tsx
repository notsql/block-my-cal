import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { diet, year } from "../../../../components/booking/form-fixture";
import {
  calls,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import { publicEventFixture } from "../../../../components/booking/public-event-fixture";
import {
  atStep,
  backTo,
  book,
  fillDetails,
  nextTo,
  pickTen,
  press,
  renderBooking,
  type,
  WHEN,
} from "./booking-flow";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => "Asia/Singapore",
}));

const OTHER_YEAR = "Other answer to Year of study";
const OTHER_DIET = "Other answer to Dietary needs";
const BLANK_OTHER = "Enter your answer";

const renderQuestions = async (form = [year({ allowOther: true })]) => {
  await renderBooking(publicEventFixture({ form, teams: [] }));
  fillDetails();
};

const pickRadio = (name: string) => {
  fireEvent.click(screen.getByRole("radio", { name }));
};

const tick = (name: string) => {
  fireEvent.click(screen.getByRole("checkbox", { name }));
};

const otherText = (name: string) => screen.getByRole("textbox", { name });

const sentAnswers = async () => {
  await nextTo(WHEN);
  await pickTen();
  await book();
  await atStep("Check your email");

  return calls.submit.mock.calls[0]?.[0].answers;
};

describe("an answer of the guest's own", () => {
  beforeEach(() => {
    resetCalls();
  });

  it("is offered only where the organiser allows it", async () => {
    await renderQuestions([year({ allowOther: true }), diet()]);

    expect(
      screen.getAllByRole("radio").at(-1)?.closest("label")?.textContent
    ).toBe("Other");
    expect(screen.queryByRole("checkbox", { name: "Other" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: OTHER_YEAR })).toBeNull();
  });

  it("must be typed once Other is chosen, and is sent as typed", async () => {
    await renderQuestions();

    pickRadio("Other");
    await waitFor(() => {
      expect(document.activeElement).toBe(otherText(OTHER_YEAR));
    });
    press("Next");

    await screen.findByText(BLANK_OTHER);
    screen.getByRole("heading", { name: "Your details" });

    type(otherText(OTHER_YEAR), "a".repeat(501));
    press("Next");
    await screen.findByText("Keep it under 500 characters");

    type(otherText(OTHER_YEAR), "Exchange");
    expect(await sentAnswers()).toEqual([
      { itemId: year().id, value: "Exchange" },
    ]);
  });

  it("gives way to an option picked instead", async () => {
    await renderQuestions();
    pickRadio("Other");
    type(otherText(OTHER_YEAR), "Exchange");

    pickRadio("Second");

    expect(await sentAnswers()).toEqual([
      { itemId: year().id, value: "Second" },
    ]);
  });

  it("is one more pick among several, kept on going back", async () => {
    await renderQuestions([diet({ allowOther: true })]);
    tick("Vegan");
    tick("Other");
    press("Next");
    await screen.findByText(BLANK_OTHER);
    type(otherText(OTHER_DIET), "Kosher");

    await nextTo(WHEN);
    await backTo("Your details");

    expect(otherText(OTHER_DIET)).toHaveProperty("value", "Kosher");
    expect(await sentAnswers()).toEqual([
      { itemId: diet().id, value: ["Vegan", "Kosher"] },
    ]);
  });

  it("is dropped from several when unticked", async () => {
    await renderQuestions([diet({ allowOther: true })]);
    tick("Vegan");
    tick("Other");
    type(otherText(OTHER_DIET), "Kosher");

    tick("Other");

    expect(await sentAnswers()).toEqual([
      { itemId: diet().id, value: ["Vegan"] },
    ]);
  });

  it("is not sent twice when it repeats a ticked option", async () => {
    await renderQuestions([diet({ allowOther: true })]);
    tick("Vegan");
    tick("Other");
    type(otherText(OTHER_DIET), "Vegan");

    expect(await sentAnswers()).toEqual([
      { itemId: diet().id, value: ["Vegan"] },
    ]);
  });
});
