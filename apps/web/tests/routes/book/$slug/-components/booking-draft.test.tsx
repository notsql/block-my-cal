import type { SavedGuestDraft } from "@bmc/models/guest";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";

import {
  aboutYou,
  motivation,
  studentNumber,
  year,
} from "../../../../components/booking/form-fixture";
import {
  calls,
  NEW_TOKEN,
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
  queryQuestion,
  question,
} from "../../../../components/booking/question-queries";
import {
  offering,
  TEN_TO_ELEVEN,
  TEN_TO_HALF_PAST,
  timeRange,
} from "../../../../components/booking/time-ranges";
import { isDisabled } from "../../../../is-disabled";
import {
  atStep,
  backTo,
  book,
  changeEmail,
  emailField,
  expectEmailRefused,
  expectVerified,
  fillDetails,
  nextTo,
  pickTen,
  press,
  renderBooking,
  TEN_LABEL,
  type,
  verifyCode,
  verifyEmail,
  WHEN,
  WHO,
  waitForSent,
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
const ADA = "ada@example.com";
const DETAILS = "Your details";
const SAVED = "Draft saved. Open this link again to carry on, on any device.";
const OFFER = "You have a saved draft";
const RESUME = "Continue where I left off";
const START_NEW = "Start a new one";
const VERIFY_FIRST = "Verify your email first";
const ANY_DRAFT = /draft|save/iu;

// A save goes 2 seconds after the last change, and 20 seconds after the save before it. The
// clock also runs by itself while a test waits, so these keep well clear of both.
const SETTLED = 2500;
const NEXT_SAVE = 21_000;
const LONG_AFTER = 60_000;

const draftFixture = (
  overrides: Partial<SavedGuestDraft> = {}
): SavedGuestDraft => ({
  answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
  name: "Grace Hopper",
  slotStarts: [],
  teamIds: [],
  times: [TEN_TO_HALF_PAST],
  ...overrides,
});

const eventWith = (overrides: Partial<PublicEvent> = {}) =>
  publicEventFixture({
    form: [studentNumber()],
    teams: [],
    verifyEmail: true,
    ...overrides,
  });

const answerDraft = (draft: SavedGuestDraft | null, proof = "proof-1") => {
  calls.verifyCode.mockResolvedValue({ draft, hasBooking: false, proof });
};

const pass = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const setVisibility = (state: "hidden" | "visible") => {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: state,
  });
  fireEvent(document, new Event("visibilitychange", { bubbles: true }));
};

const typeName = (name = "Grace Hopper") => {
  type(screen.getByLabelText("Name"), name);
};

const saves = () => calls.saveDraft.mock.calls.map(([input]) => input);

const waitForOffer = async () =>
  await screen.findByRole("region", { name: OFFER });

const isPicked = async () =>
  (await screen.findByRole("button", { name: TEN_LABEL })).getAttribute(
    "aria-pressed"
  ) === "true";

beforeEach(() => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "Date",
    ],
  });
  resetCalls();
  answerDraft(null);
});

afterEach(() => {
  Reflect.deleteProperty(document, "visibilityState");
  vi.useRealTimers();
});

it("has no drafts where emails are not verified", async () => {
  await renderBooking(eventWith({ verifyEmail: false }), []);
  expect(screen.queryByRole("button", { name: ANY_DRAFT })).toBeNull();
  type(question("textbox", "Student number"), "A0123456X");
  fillDetails();
  expect(isDisabled(emailField())).toBe(false);
  expect(screen.queryByRole("button", { name: "Get code" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Change email" })).toBeNull();
  expect(screen.queryByText("Verified")).toBeNull();

  await nextTo(WHEN);
  await screen.findByText("No times are free right now", { exact: false });
  await pass(LONG_AFTER);
  setVisibility("hidden");

  expect(screen.queryByRole("button", { name: ANY_DRAFT })).toBeNull();
  expect(screen.queryByText(ANY_DRAFT)).toBeNull();
  expect(calls.sendCode).not.toHaveBeenCalled();
  expect(calls.verifyCode).not.toHaveBeenCalled();
  expect(calls.saveDraft).not.toHaveBeenCalled();
});

describe("coming back to a saved draft", () => {
  const verifyToOffer = async () => {
    type(emailField(), GRACE);
    press("Get code");
    await verifyCode();

    return await waitForOffer();
  };

  it("asks first, then fills in everything and goes to the times", async () => {
    answerDraft(draftFixture());
    await renderBooking(eventWith());

    const offer = await verifyToOffer();

    within(offer).getByRole("button", { name: START_NEW });
    await expectVerified();
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(queryQuestion("textbox", "Student number")).toBeNull();
    await pass(LONG_AFTER);
    setVisibility("hidden");
    setVisibility("visible");
    expect(calls.saveDraft).not.toHaveBeenCalled();

    await changeEmail();
    expect(screen.queryByRole("region", { name: OFFER })).toBeNull();
    press("Get code");
    await waitForOffer();
    press(RESUME);

    await atStep(WHEN);
    expect(await isPicked()).toBe(true);
    // It is what is saved already.
    await pass(LONG_AFTER);
    expect(calls.saveDraft).not.toHaveBeenCalled();
    await book();
    await waitForSent();
    expect(calls.submit.mock.calls[0]?.[0]).toEqual({
      answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
      email: GRACE,
      name: "Grace Hopper",
      proof: "proof-1",
      times: [TEN_TO_HALF_PAST],
      slug: SLUG,
      teamIds: [],
    });
    expect(calls.sendCode).toHaveBeenCalledOnce();
  });

  it("goes to the first step with something required left, without answers that no longer fit", async () => {
    answerDraft(
      draftFixture({
        answers: [
          { itemId: studentNumber().id, value: "A0123456X" },
          { itemId: year().id, value: "Fourth" },
        ],
        times: [TEN_TO_HALF_PAST, timeRange("14:00", "14:30")],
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
    await verifyToOffer();

    press(RESUME);

    await atStep("About you");
    expect(screen.getAllByRole("radio").some(isChecked)).toBe(false);
    fireEvent.click(screen.getByRole("radio", { name: "Second" }));
    await nextTo(WHEN);
    expect(await isPicked()).toBe(true);
    await screen.findByText(
      "1 time you picked isn't free for these teams, so it's left out."
    );
  });

  it("starts a new one with none of the draft in it", async () => {
    answerDraft(draftFixture());
    await renderBooking(eventWith());
    await verifyToOffer();

    press(START_NEW);

    expect(await screen.findByLabelText("Name")).toHaveProperty("value", "");
    expect(question("textbox", "Student number")).toHaveProperty("value", "");
    expect(screen.queryByRole("region", { name: OFFER })).toBeNull();
    typeName("Grace Murray");
    await pass(SETTLED);
    expect(saves()).toEqual([
      {
        answers: [],
        email: GRACE,
        name: "Grace Murray",
        proof: "proof-1",
        times: [],
        slug: SLUG,
        teamIds: [],
      },
    ]);
    await nextTo(WHEN);
    expect(await isPicked()).toBe(false);
  });
});

describe("saving a draft by itself", () => {
  // The line that says a draft is saved comes before the step; the code has news of its own.
  const queryDraftLine = (heading: string) => {
    const start = screen.getByRole("heading", { name: heading });

    return screen
      .queryAllByRole("status")
      .find(
        (line) =>
          start.compareDocumentPosition(line) ===
          Node.DOCUMENT_POSITION_PRECEDING
      );
  };

  it("has a line for the news once the email is verified, before the first save", async () => {
    await renderBooking(eventWith());
    expect(queryDraftLine(DETAILS)).toBeUndefined();
    type(emailField(), GRACE);
    press("Get code");
    await atStep("Check your email");
    expect(queryDraftLine("Check your email")).toBeUndefined();

    await verifyCode();
    await screen.findByLabelText("Name");

    const line = queryDraftLine(DETAILS);
    expect(line?.textContent).toBe("");
    typeName();
    await pass(SETTLED);
    // The same element, as screen readers only announce a change to one already there.
    expect((await screen.findByText(SAVED)).closest("[role=status]")).toBe(
      line
    );
  });

  it("saves each change from any step, spaced out, and says so", async () => {
    await renderBooking(eventWith());
    await verifyEmail();
    typeName();
    type(question("textbox", "Student number"), "A0123456X");

    await pass(1000);
    expect(calls.saveDraft).not.toHaveBeenCalled();
    await pass(1500);

    const first = {
      answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
      email: GRACE,
      name: "Grace Hopper",
      proof: "proof-1",
      times: [],
      slug: SLUG,
      teamIds: [],
    };
    expect(saves()).toEqual([first]);
    const news = await screen.findByText(SAVED);
    expect(news.closest("[role=status]")).not.toBeNull();

    typeName("Grace");
    expect(screen.queryByText(SAVED)).toBeNull();
    await pass(10_000);
    typeName("Grace Murray");
    expect(calls.saveDraft).toHaveBeenCalledOnce();
    await pass(11_000);
    const second = { ...first, name: "Grace Murray" };
    expect(saves()).toEqual([first, second]);

    await nextTo(WHEN);
    await screen.findByText(SAVED);
    await pickTen();
    expect(screen.queryByText(SAVED)).toBeNull();
    await pass(NEXT_SAVE);
    expect(saves()).toEqual([
      first,
      second,
      { ...second, times: [TEN_TO_HALF_PAST] },
    ]);

    // Nothing has changed since.
    await pass(LONG_AFTER);
    setVisibility("hidden");
    expect(calls.saveDraft).toHaveBeenCalledTimes(3);
    expect(calls.sendCode).toHaveBeenCalledOnce();
  });

  it("saves nothing while only the email is filled in", async () => {
    // One team is chosen for the guest.
    await renderBooking(
      eventWith({ teams: [{ id: SOFTWARE, name: "Software" }] })
    );
    await verifyEmail();

    await pass(LONG_AFTER);
    setVisibility("hidden");

    expect(calls.saveDraft).not.toHaveBeenCalled();
  });

  it("keeps the picks that are not on offer now", async () => {
    await renderBooking(publicEventFixture({ verifyEmail: true }));
    calls.listTimes.mockImplementation(({ teamIds }: { teamIds: string[] }) =>
      Promise.resolve(
        offering(teamIds.length > 1 ? TEN_TO_HALF_PAST : TEN_TO_ELEVEN)
      )
    );
    await verifyEmail();
    typeName();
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

    await pass(NEXT_SAVE);

    const saved = saves().at(-1);
    expect(saved?.times).toEqual([TEN_TO_ELEVEN]);
    expect(new Set(saved?.teamIds)).toEqual(new Set([MECHANICAL, SOFTWARE]));
  });

  it("saves at once when the page is hidden", async () => {
    await renderBooking(eventWith());
    await verifyEmail();
    typeName();
    await pass(SETTLED);
    expect(calls.saveDraft).toHaveBeenCalledOnce();
    typeName("Grace Murray");

    setVisibility("hidden");

    await waitFor(() => {
      expect(calls.saveDraft).toHaveBeenCalledTimes(2);
    });
    expect(saves()[1]).toMatchObject({ name: "Grace Murray" });
  });

  it("never sends two saves at once", async () => {
    const saving = Promise.withResolvers<unknown>();
    calls.saveDraft.mockReturnValueOnce(saving.promise);
    await renderBooking(eventWith());
    await verifyEmail();
    typeName();
    await pass(SETTLED);
    typeName("Grace Murray");

    await pass(LONG_AFTER);
    expect(calls.saveDraft).toHaveBeenCalledOnce();

    saving.resolve({});
    await pass(NEXT_SAVE);
    expect(saves().map(({ name }) => name)).toEqual([
      "Grace Hopper",
      "Grace Murray",
    ]);
  });

  it("tries again quietly after a failure, with the latest contents", async () => {
    calls.saveDraft.mockRejectedValueOnce(
      refusal("TOO_MANY_REQUESTS", "Too many tries; wait a minute")
    );
    await renderBooking(eventWith());
    await verifyEmail();
    typeName();
    await pass(SETTLED);
    expect(calls.saveDraft).toHaveBeenCalledOnce();

    screen.getByRole("heading", { name: DETAILS });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Too many tries; wait a minute")).toBeNull();
    expect(screen.queryByText(SAVED)).toBeNull();
    type(question("textbox", "Student number"), "A0123456X");
    await pass(10_000);
    expect(calls.saveDraft).toHaveBeenCalledOnce();
    await pass(11_000);

    expect(calls.saveDraft).toHaveBeenCalledTimes(2);
    expect(saves()[1]).toMatchObject({
      answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
    });
    await screen.findByText(SAVED);
  });

  it.each(["CONFLICT", "FORBIDDEN"])(
    "stops after a %s, leaving the booking to report it",
    async (code) => {
      calls.saveDraft.mockRejectedValue(refusal(code, "Not this address"));
      await renderBooking(eventWith());
      await verifyEmail();
      typeName();
      await pass(SETTLED);
      expect(calls.saveDraft).toHaveBeenCalledOnce();

      typeName("Grace Murray");
      await pass(LONG_AFTER);

      expect(calls.saveDraft).toHaveBeenCalledOnce();
      expect(screen.queryByText("Not this address")).toBeNull();
      await expectVerified();
      await nextTo(WHEN);
      await pickTen();
      calls.submit.mockRejectedValueOnce(refusal(code, "Not this address"));
      await book();
      await atStep(DETAILS);
      await expectEmailRefused("Not this address");
      screen.getByRole("button", { name: "Get code" });
    }
  );

  it("carries on once verified again, without asking about its own draft", async () => {
    await renderBooking(eventWith());
    await verifyEmail();
    typeName();
    await pass(SETTLED);
    expect(calls.saveDraft).toHaveBeenCalledOnce();
    await nextTo(WHEN);
    await pickTen();
    calls.submit.mockRejectedValueOnce(refusal("FORBIDDEN", VERIFY_FIRST));
    await book();
    await atStep(DETAILS);
    await expectEmailRefused(VERIFY_FIRST);
    answerDraft(draftFixture({ answers: [], times: [] }), "proof-2");

    press("Get code");
    await verifyCode();

    expect(await screen.findByLabelText("Name")).toHaveProperty(
      "value",
      "Grace Hopper"
    );
    expect(screen.queryByRole("region", { name: OFFER })).toBeNull();
    typeName("Grace Murray");
    await pass(NEXT_SAVE);
    expect(saves().at(-1)).toMatchObject({
      name: "Grace Murray",
      proof: "proof-2",
      times: [TEN_TO_HALF_PAST],
    });
  });

  it("saves nothing under an address that is not verified", async () => {
    await renderBooking(eventWith());
    await verifyEmail();
    typeName();

    await changeEmail();
    type(emailField(), ADA);
    await pass(LONG_AFTER);
    setVisibility("hidden");
    setVisibility("visible");
    expect(calls.saveDraft).not.toHaveBeenCalled();

    answerDraft(null, "proof-2");
    await verifyEmail(ADA);
    typeName("Ada Lovelace");
    await pass(NEXT_SAVE);
    expect(saves()).toHaveLength(1);
    expect(saves()[0]).toMatchObject({
      email: ADA,
      name: "Ada Lovelace",
      proof: "proof-2",
    });
  });

  it("goes to the booking an address already has, saving nothing under it", async () => {
    const { router, waitForOwnPage } = await renderBooking(eventWith());
    await verifyEmail();
    typeName();
    await changeEmail();
    type(emailField(), ADA);
    press("Get code");
    calls.verifyCode.mockResolvedValue({
      draft: null,
      hasBooking: true,
      proof: "proof-2",
    });

    await verifyCode();

    await waitForOwnPage("proof-2");
    // The booking page is not left behind for the back button.
    expect(router.history.length).toBe(1);
    // The form would show what was typed, as this router keeps the page on screen.
    expect(screen.queryByLabelText("Name")).toBeNull();
    await pass(LONG_AFTER);
    setVisibility("hidden");
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(calls.saveDraft).not.toHaveBeenCalled();
  });

  // One save has gone, and the time picked since is still to be saved.
  const bookWithUnsaved = async () => {
    const page = await renderBooking(eventWith());
    await verifyEmail();
    typeName();
    await pass(SETTLED);
    expect(calls.saveDraft).toHaveBeenCalledOnce();
    await nextTo(WHEN);
    await pickTen();
    await book();
    await waitForSent();

    return page;
  };

  it("saves nothing during or after a booking", async () => {
    const booking = Promise.withResolvers<{ token: string }>();
    calls.submit.mockReturnValueOnce(booking.promise);
    const { waitForOwnPage } = await bookWithUnsaved();

    await pass(LONG_AFTER);
    setVisibility("hidden");
    setVisibility("visible");
    expect(calls.saveDraft).toHaveBeenCalledOnce();

    booking.resolve({ token: NEW_TOKEN });
    await waitForOwnPage();
    await pass(LONG_AFTER);
    setVisibility("hidden");
    expect(calls.saveDraft).toHaveBeenCalledOnce();
  });

  it("saves again once a booking is refused", async () => {
    calls.submit.mockRejectedValueOnce(
      refusal("TOO_MANY_REQUESTS", "Too many tries; wait a minute")
    );
    await bookWithUnsaved();
    await screen.findByText("Too many tries; wait a minute");

    await pass(NEXT_SAVE);

    expect(calls.saveDraft).toHaveBeenCalledTimes(2);
    expect(saves()[1]).toMatchObject({ times: [TEN_TO_HALF_PAST] });
  });
});
