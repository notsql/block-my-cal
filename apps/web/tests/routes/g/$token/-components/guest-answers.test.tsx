import type { FormAnswer, FormItem } from "@bmc/models/form-item";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";
import type { GuestBooking } from "@/routes/g/$token/-components/guest-booking-types";

import {
  aboutYou,
  diet,
  driver,
  motivation,
  STUDENT_PATTERN,
  studentNumber,
  year,
} from "../../../../components/booking/form-fixture";
import {
  calls,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import { publicEventFixture } from "../../../../components/booking/public-event-fixture";
import {
  follows,
  hasFocus,
  isChecked,
  isInvalid,
  question,
} from "../../../../components/booking/question-queries";
import {
  offering,
  TEN_TO_HALF_PAST,
} from "../../../../components/booking/time-ranges";
import { drag } from "../../../../drag";
import {
  guestBookingFixture,
  openGuestPage,
  press,
  SENT_MEETING,
  TOKEN,
} from "../guest-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => "Asia/Singapore",
}));

const TEN_LABEL = "Sat 09/01, 10:00 to 10:15";
const BLANK = "Answer this question";
const ANSWERS_LINK = /^Your answers/u;
const ANY_HEADING = /^H[1-6]$/u;
const ANSWERS_PATH = `/g/${TOKEN}/answers`;

const FORM = [
  studentNumber(),
  aboutYou(),
  motivation(),
  year(),
  diet(),
  driver(),
];

const ANSWERS: FormAnswer[] = [
  { itemId: studentNumber().id, value: "A0123456X" },
  { itemId: motivation().id, value: "I like\nrobots" },
  { itemId: diet().id, value: ["Vegan", "Halal"] },
  { itemId: driver().id, value: false },
];

const answered = (
  overrides: Partial<GuestBooking> = {},
  event: Partial<PublicEvent> = {}
) =>
  guestBookingFixture({
    answers: ANSWERS,
    event: publicEventFixture({ form: FORM, ...event }),
    ...overrides,
  });

const openAnswers = async (booking = answered()) => {
  calls.getMine.mockResolvedValue(booking);
  const page = await openGuestPage("/answers");
  await screen.findByRole("heading", { name: "Your answers" });

  return page;
};

const startEditing = async (
  form: FormItem[] = FORM,
  answers: FormAnswer[] = ANSWERS
) => {
  const page = await openAnswers(answered({ answers }, { form }));
  press("Edit answers");
  await screen.findByRole("button", { name: "Save" });

  return page;
};

const answerTo = (label: string) =>
  screen.getAllByRole("term").find(({ textContent }) => textContent === label)
    ?.nextElementSibling?.textContent;

const queryEditAnswers = () =>
  screen.queryByRole("button", { name: "Edit answers" });

const invitedWith = (form: FormItem[]) =>
  answered({ answers: [], name: "", times: [], status: "invited" }, { form });

describe("a guest's answers", () => {
  beforeEach(() => {
    resetCalls();
    calls.listTimes.mockResolvedValue(offering(TEN_TO_HALF_PAST));
  });

  it("have a page of their own, which the browser's Back leaves", async () => {
    calls.getMine.mockResolvedValue(answered());
    const { router } = await openGuestPage();
    const link = await screen.findByRole("link", { name: ANSWERS_LINK });
    expect(link.textContent).toContain("4 answers");
    expect(screen.queryByText("A0123456X")).toBeNull();

    fireEvent.click(link);

    const heading = await screen.findByRole("heading", {
      name: "Your answers",
    });
    expect(router.state.location.pathname).toBe(ANSWERS_PATH);
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
    expect(screen.queryByText("Sat 09/01")).toBeNull();

    act(() => {
      router.history.back();
    });

    await screen.findByRole("heading", { name: "We have your times" });
    fireEvent.click(screen.getByRole("link", { name: ANSWERS_LINK }));
    fireEvent.click(
      await screen.findByRole("link", { name: "Back to your booking" })
    );
    await screen.findByRole("heading", { name: "We have your times" });
  });

  it("are grouped by section, with every question", async () => {
    await openAnswers();

    const number = screen.getByText("Student number");
    const section = screen.getByRole("heading", { name: "About you" });
    expect(follows(number, section)).toBe(true);
    expect(follows(section, screen.getByText("Why robotics?"))).toBe(true);
    expect(answerTo("Student number")).toBe("A0123456X");
    expect(answerTo("Why robotics?")).toBe("I like\nrobots");
    expect(answerTo("Year of study")).toBe("No answer");
    expect(answerTo("Dietary needs")).toBe("Vegan, Halal");
    expect(answerTo("Can you drive?")).toBe("No");
  });

  it("are not on the booking when the form asks nothing", async () => {
    calls.getMine.mockResolvedValue(
      answered({ answers: [] }, { form: [aboutYou()] })
    );
    await openGuestPage();

    await screen.findByRole("region", { name: "Your times" });
    expect(screen.queryByRole("link", { name: ANSWERS_LINK })).toBeNull();
  });

  describe("while editing them", () => {
    it("are the only thing asked for, and saved by themselves", async () => {
      const { router } = await startEditing();
      await waitFor(() => {
        expect(document.activeElement?.tagName).toMatch(ANY_HEADING);
      });
      expect(screen.queryByRole("button", { name: TEN_LABEL })).toBeNull();
      const number = question("textbox", "Student number");
      expect(number).toHaveProperty("value", "A0123456X");
      expect(isChecked(screen.getByRole("checkbox", { name: "Vegan" }))).toBe(
        true
      );
      expect(isChecked(screen.getByRole("radio", { name: "No" }))).toBe(true);

      fireEvent.change(number, { target: { value: "B7654321Y" } });
      fireEvent.click(screen.getByRole("radio", { name: "Second" }));
      const saved: FormAnswer[] = [
        { itemId: studentNumber().id, value: "B7654321Y" },
        { itemId: motivation().id, value: "I like\nrobots" },
        { itemId: year().id, value: "Second" },
        { itemId: diet().id, value: ["Vegan", "Halal"] },
        { itemId: driver().id, value: false },
      ];
      calls.getMine.mockResolvedValue(answered({ answers: saved }));
      press("Save");

      const edit = await screen.findByRole("button", { name: "Edit answers" });
      expect(calls.changeAnswers.mock.calls).toEqual([
        [{ answers: saved, token: TOKEN }],
      ]);
      expect(calls.changeSlots).not.toHaveBeenCalled();
      expect(answerTo("Student number")).toBe("B7654321Y");
      expect(router.state.location.pathname).toBe(ANSWERS_PATH);
      await waitFor(() => {
        expect(document.activeElement).toBe(edit);
      });
    });

    it("are left as they were by Back", async () => {
      await startEditing();
      fireEvent.change(question("textbox", "Student number"), {
        target: { value: "B7654321Y" },
      });

      press("Back");

      const edit = await screen.findByRole("button", { name: "Edit answers" });
      expect(answerTo("Student number")).toBe("A0123456X");
      expect(calls.changeAnswers).not.toHaveBeenCalled();
      await waitFor(() => {
        expect(document.activeElement).toBe(edit);
      });

      press("Edit answers");
      await screen.findByRole("button", { name: "Save" });
      expect(question("textbox", "Student number")).toHaveProperty(
        "value",
        "A0123456X"
      );
    });

    it.each<[string, FormItem, string, string]>([
      ["be given when required", studentNumber({ required: true }), "", BLANK],
      [
        "fit their format",
        studentNumber({ pattern: STUDENT_PATTERN }),
        "12345",
        "Enter it like A0000000A",
      ],
    ])("must %s", async (_case, item, value, problem) => {
      await startEditing([item]);
      const number = question("textbox", "Student number");
      fireEvent.change(number, { target: { value } });

      press("Save");

      await screen.findByText(problem);
      expect(isInvalid(number)).toBe(true);
      await waitFor(() => {
        expect(hasFocus(number)).toBe(true);
      });
      expect(calls.changeAnswers).not.toHaveBeenCalled();
    });

    it("show one of the guest's own as Other, and save it again", async () => {
      const answers: FormAnswer[] = [
        { itemId: year().id, value: "Exchange" },
        { itemId: diet().id, value: ["Vegan", "Kosher"] },
      ];
      await startEditing(
        [year({ allowOther: true }), diet({ allowOther: true })],
        answers
      );

      expect(
        screen.getByRole("textbox", { name: "Other answer to Year of study" })
      ).toHaveProperty("value", "Exchange");
      expect(
        screen.getByRole("textbox", { name: "Other answer to Dietary needs" })
      ).toHaveProperty("value", "Kosher");
      press("Save");

      await waitFor(() => {
        expect(calls.changeAnswers.mock.calls[0]?.[0]).toMatchObject({
          answers,
        });
      });
    });
  });

  it.each<[string, Partial<GuestBooking>, Partial<PublicEvent>]>([
    ["only times can be changed", {}, { changeScope: "times_only" }],
    [
      "only times can be changed, even when no meeting fitted",
      { status: "unassigned" },
      { changeScope: "times_only" },
    ],
    ["nothing can be changed", {}, { changeScope: "nothing" }],
    [
      "nothing can be changed, even when no meeting fitted",
      { status: "unassigned" },
      { changeScope: "nothing" },
    ],
    ["the event is closed", {}, { status: "closed" }],
    ["the meeting is sent", { meeting: SENT_MEETING, status: "sent" }, {}],
  ])("can be read but not edited when %s", async (_case, booking, event) => {
    await openAnswers(answered(booking, event));

    expect(answerTo("Student number")).toBe("A0123456X");
    expect(queryEditAnswers()).toBeNull();
  });

  it("can be edited when no meeting fitted", async () => {
    await openAnswers(answered({ status: "unassigned" }));

    expect(queryEditAnswers()).not.toBeNull();
  });

  it("stay out of the times an unassigned guest chooses again", async () => {
    calls.getMine.mockResolvedValue(
      answered({ times: [TEN_TO_HALF_PAST], status: "unassigned" })
    );
    await openGuestPage();

    await screen.findByRole("heading", { name: "Choose new times" });
    await screen.findByRole("button", { name: TEN_LABEL });
    expect(screen.queryByRole("textbox")).toBeNull();
    screen.getByRole("link", { name: ANSWERS_LINK });
    press("Save times");

    await waitFor(() => {
      expect(calls.changeSlots).toHaveBeenCalledOnce();
    });
    expect(calls.changeSlots.mock.calls[0]?.[0]).not.toHaveProperty("answers");
  });

  it("are asked of an invited guest, going to the first problem each time", async () => {
    calls.getMine.mockResolvedValue(
      invitedWith([studentNumber({ required: true })])
    );
    await openGuestPage();
    const name = await screen.findByRole("textbox", { name: "Your name" });
    const number = question("textbox", "Student number");
    const time = await screen.findByRole("button", { name: TEN_LABEL });
    expect(follows(name, number)).toBe(true);

    press("Save changes");
    await waitFor(() => {
      expect(document.activeElement).toBe(name);
    });

    fireEvent.change(name, { target: { value: "Grace Hopper" } });
    press("Save changes");
    await waitFor(() => {
      expect(document.activeElement).toBe(number);
    });

    fireEvent.change(number, { target: { value: "A0123456X" } });
    press("Save changes");
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: "When are you free?" })
      );
    });
    expect(calls.changeSlots).not.toHaveBeenCalled();

    drag(
      time,
      screen.getByRole("button", { name: "Sat 09/01, 10:15 to 10:30" })
    );
    press("Save changes");
    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toMatchObject({
        answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
        name: "Grace Hopper",
        times: [TEN_TO_HALF_PAST],
        token: TOKEN,
      });
    });
  });
});
