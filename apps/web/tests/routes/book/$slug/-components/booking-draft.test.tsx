import type { GuestDraft } from "@bmc/models/guest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";

import {
  aboutYou,
  motivation,
  studentNumber,
  year,
} from "../../../../components/booking/form-fixture";
import {
  calls,
  refusal,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import {
  MECHANICAL,
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import {
  isChecked,
  question,
} from "../../../../components/booking/question-queries";
import {
  atStep,
  backTo,
  book,
  codeField,
  emailField,
  fillDetails,
  nextTo,
  pickTen,
  press,
  renderBooking,
  TEN,
  TEN_LABEL,
  type,
  verifyCode,
  WHEN,
  WHO,
} from "./booking-flow";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => "Asia/Singapore",
}));

const GRACE = "grace@example.com";
const HALF_TEN = new Date("2027-01-09T02:30:00Z");
const DETAILS = "Your details";
const SAVE = "Save for later";
const SAVED =
  "Saved. We've emailed you a link. Enter a code sent to grace@example.com to carry on, on any device.";
const CONTINUE = "Continue a saved draft";
const NOT_FOUND = "We couldn't find a draft for this email";
const USE_DRAFT = "Use saved draft";
const KEEP_TYPED = "Keep what I've typed";
const NONE_FREE = "No times are free right now";
const EMAIL_NAME = /email/iu;

const draftFixture = (overrides: Partial<GuestDraft> = {}): GuestDraft => ({
  answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
  name: "Grace Hopper",
  slotStarts: [TEN],
  teamIds: [],
  ...overrides,
});

const eventWith = (overrides: Partial<PublicEvent> = {}) =>
  publicEventFixture({ form: [studentNumber()], teams: [], ...overrides });

const answerDraft = (draft: GuestDraft | null) => {
  calls.verifyCode.mockResolvedValue({ draft, proof: "proof-1" });
};

const toTimes = async () => {
  fillDetails();
  await nextTo(WHEN);
};

const isPicked = async () =>
  (await screen.findByRole("button", { name: TEN_LABEL })).getAttribute(
    "aria-pressed"
  ) === "true";

// Opens the section for going back to a draft, which has an email field of its own and a
// "Send code" button, then enters the code.
const continueDraft = async () => {
  const main = emailField();
  press(CONTINUE);
  const own = await waitFor(() => {
    const found = screen
      .getAllByRole("textbox", { name: EMAIL_NAME })
      .find((field) => field !== main);

    if (found === undefined) {
      throw new Error("The draft section has no email field of its own");
    }

    return found;
  });
  type(own, GRACE);
  press("Send code");
  await verifyCode();
};

describe("saving a booking for later", () => {
  beforeEach(() => {
    resetCalls();
    answerDraft(null);
  });

  it("proves the address on the spot, saves, and saves again at once", async () => {
    await renderBooking(eventWith());
    type(question("textbox", "Student number"), "A0123456X");
    await toTimes();
    await pickTen();

    press(SAVE);

    await codeField();
    screen.getByRole("heading", { name: WHEN });
    expect(calls.sendCode.mock.calls).toEqual([
      [{ slug: SLUG, email: GRACE, forDraft: true }],
    ]);
    expect(calls.saveDraft).not.toHaveBeenCalled();

    await verifyCode();

    await screen.findByText(SAVED);
    const saved = {
      answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
      email: GRACE,
      name: "Grace Hopper",
      proof: "proof-1",
      slotStarts: [TEN],
      slug: SLUG,
      teamIds: [],
    };
    expect(calls.saveDraft.mock.calls).toEqual([[saved]]);
    screen.getByRole("heading", { name: WHEN });

    // Still the guest's to edit.
    await pickTen();
    press(SAVE);

    await waitFor(() => {
      expect(calls.saveDraft.mock.calls[1]).toEqual([
        { ...saved, slotStarts: [] },
      ]);
    });
    expect(calls.sendCode).toHaveBeenCalledOnce();
    expect(calls.submit).not.toHaveBeenCalled();
  });

  it("asks for no second code from an address already verified", async () => {
    await renderBooking(eventWith({ verifyEmail: true }));
    fillDetails();
    press("Next");
    await verifyCode();
    await atStep(WHEN);

    press(SAVE);

    await screen.findByText(SAVED);
    expect(calls.sendCode).toHaveBeenCalledOnce();
    expect(calls.saveDraft.mock.calls[0]?.[0]).toMatchObject({
      proof: "proof-1",
    });
  });

  it("works when no time is free", async () => {
    await renderBooking(eventWith(), []);
    await toTimes();
    await screen.findByText(NONE_FREE, { exact: false });

    press(SAVE);
    await verifyCode();

    await screen.findByText(SAVED);
    expect(calls.saveDraft.mock.calls[0]?.[0]).toMatchObject({
      slotStarts: [],
    });
  });

  it("keeps the picks that are not on offer now", async () => {
    await renderBooking(publicEventFixture());
    calls.slots.mockImplementation(({ teamIds }: { teamIds: string[] }) =>
      Promise.resolve(teamIds.length > 1 ? [TEN] : [TEN, HALF_TEN])
    );
    fillDetails();
    await nextTo(WHO);
    fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));
    await nextTo(WHEN);
    fireEvent.click(
      await screen.findByRole("button", { name: "Sat 09/01, pick all" })
    );
    await backTo(WHO);
    fireEvent.click(screen.getByRole("checkbox", { name: "Mechanical" }));
    await nextTo(WHEN);
    await screen.findByRole("button", { name: TEN_LABEL });

    press(SAVE);
    await verifyCode();

    await screen.findByText(SAVED);
    const saved = calls.saveDraft.mock.calls[0]?.[0];
    expect(
      new Set(saved.slotStarts.map((start: Date) => start.getTime()))
    ).toEqual(new Set([TEN.getTime(), HALF_TEN.getTime()]));
    expect(new Set(saved.teamIds)).toEqual(new Set([MECHANICAL, SOFTWARE]));
  });

  it("says when it could not save", async () => {
    calls.saveDraft.mockRejectedValueOnce(
      refusal("TOO_MANY_REQUESTS", "Too many tries; wait a minute")
    );
    await renderBooking(eventWith());
    await toTimes();

    press(SAVE);
    await verifyCode();

    await screen.findByText("Too many tries; wait a minute");
    expect(screen.queryByText(SAVED)).toBeNull();
  });
});

describe("carrying on with a saved draft", () => {
  beforeEach(() => {
    resetCalls();
  });

  it("fills in everything and goes to the times, ready to book", async () => {
    answerDraft(draftFixture());
    await renderBooking(eventWith({ verifyEmail: true }));

    await continueDraft();

    await atStep(WHEN);
    expect(calls.sendCode.mock.calls).toEqual([
      [{ slug: SLUG, email: GRACE, forDraft: true }],
    ]);
    expect(await isPicked()).toBe(true);
    await book();
    await waitFor(() => {
      expect(calls.submit.mock.calls[0]?.[0]).toEqual({
        answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
        email: GRACE,
        name: "Grace Hopper",
        proof: "proof-1",
        slotStarts: [TEN],
        slug: SLUG,
        teamIds: [],
      });
    });
  });

  it("goes to the first step with something required left, without answers that no longer fit", async () => {
    answerDraft(
      draftFixture({
        answers: [
          { itemId: studentNumber().id, value: "A0123456X" },
          { itemId: year().id, value: "Fourth" },
        ],
        slotStarts: [TEN, HALF_TEN],
      })
    );
    await renderBooking(
      eventWith({
        form: [
          studentNumber(),
          motivation(),
          aboutYou(),
          year({ required: true }),
        ],
      })
    );

    await continueDraft();

    await atStep("About you");
    expect(screen.getAllByRole("radio").some(isChecked)).toBe(false);
    fireEvent.click(screen.getByRole("radio", { name: "Second" }));
    await nextTo(WHEN);
    expect(await isPicked()).toBe(true);
    await screen.findByText(
      "1 time you picked isn't free for these teams, so it's left out."
    );
  });

  it("keeps what is typed, and the proof, when there is none", async () => {
    answerDraft(null);
    await renderBooking(eventWith({ verifyEmail: true }));
    fillDetails();
    type(question("textbox", "Student number"), "B7654321Y");

    await continueDraft();

    await screen.findByText(NOT_FOUND, { exact: false });
    expect(screen.getByLabelText("Name")).toHaveProperty(
      "value",
      "Grace Hopper"
    );
    expect(question("textbox", "Student number")).toHaveProperty(
      "value",
      "B7654321Y"
    );
    await nextTo(WHEN);
    expect(calls.sendCode).toHaveBeenCalledOnce();
  });
});

describe("a draft that comes back on verifying to book", () => {
  beforeEach(() => {
    resetCalls();
    answerDraft(draftFixture());
  });

  const verifyToBook = async (typed: string) => {
    await renderBooking(eventWith({ verifyEmail: true }));
    fillDetails();
    type(question("textbox", "Student number"), typed);
    press("Next");
    await verifyCode();
  };

  const bookedAnswer = async () => {
    await book();
    await waitFor(() => {
      expect(calls.submit).toHaveBeenCalledOnce();
    });

    return calls.submit.mock.calls[0]?.[0].answers[0]?.value;
  };

  it("is filled in when nothing else has been typed", async () => {
    await verifyToBook("");

    await atStep(WHEN);
    expect(screen.queryByRole("button", { name: USE_DRAFT })).toBeNull();
    expect(await isPicked()).toBe(true);
    expect(await bookedAnswer()).toBe("A0123456X");
  });

  it("never replaces typed answers unasked", async () => {
    await verifyToBook("B7654321Y");

    fireEvent.click(await screen.findByRole("button", { name: KEEP_TYPED }));

    await atStep(WHEN);
    expect(await isPicked()).toBe(false);
    await pickTen();
    expect(await bookedAnswer()).toBe("B7654321Y");
  });

  it("replaces typed answers when asked to", async () => {
    await verifyToBook("B7654321Y");

    fireEvent.click(await screen.findByRole("button", { name: USE_DRAFT }));

    await atStep(WHEN);
    expect(await isPicked()).toBe(true);
    expect(await bookedAnswer()).toBe("A0123456X");
  });
});

it("offers drafts beside the details only", async () => {
  resetCalls();
  await renderBooking(eventWith());
  screen.getByRole("button", { name: CONTINUE });
  expect(screen.queryByRole("button", { name: SAVE })).toBeNull();

  await toTimes();
  expect(screen.queryByRole("button", { name: CONTINUE })).toBeNull();
  screen.getByRole("button", { name: SAVE });
  expect(screen.queryByRole("heading", { name: DETAILS })).toBeNull();
});
