import type { FormAnswer, FormItem } from "@bmc/models/form-item";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GuestBooking } from "@/routes/g/$token/-components/guest-booking-types";
import { GuestBookingView } from "@/routes/g/$token/-components/guest-booking-view";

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
import { getMessage } from "../../../../components/booking/message-queries";
import {
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import {
  follows,
  hasFocus,
  isChecked,
  isInvalid,
  keepsLineBreaks,
  question,
} from "../../../../components/booking/question-queries";
import { renderWithRouter } from "../../../../render-with-router";

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

const TOKEN = "tok_abc";
const TEN = new Date("2027-01-09T02:00:00Z");
const TEN_LABEL = "Sat 09/01, 10:00 to 10:30";
const BLANK = "Answer this question";
const YOUR_TIMES = /^Your times/u;

const FORM = [
  studentNumber(),
  aboutYou({ description: "So we can place you." }),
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

const renderBooking = (
  overrides: Partial<GuestBooking> = {},
  form: FormItem[] = FORM
) => {
  const event = publicEventFixture({ form });

  renderWithRouter(
    <GuestBookingView
      booking={{
        answers: ANSWERS,
        email: "grace@example.com",
        event,
        eventName: event.name,
        meeting: null,
        name: "Grace Hopper",
        publicSlug: SLUG,
        slotStarts: [TEN],
        status: "submitted",
        teamIds: [SOFTWARE],
        ...overrides,
      }}
      event={event}
      localTimeZone="Asia/Singapore"
      token={TOKEN}
    />
  );
};

const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

const viewSent = async () => {
  fireEvent.click(
    await screen.findByRole("button", { name: "View what you sent" })
  );
  await screen.findByRole("heading", { name: YOUR_TIMES });
};

const startChanging = async () => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Change times or answers" })
  );
  // The picked time counts once the times on offer have loaded.
  await screen.findByRole("button", { name: TEN_LABEL });
};

describe("a guest's answers", () => {
  beforeEach(() => {
    resetCalls();
    calls.slots.mockResolvedValue([TEN]);
    toast.success.mockReset();
  });

  describe("on the summary", () => {
    it("are listed after the times", async () => {
      renderBooking();
      await viewSent();

      const heading = await screen.findByRole("heading", {
        name: "Your answers",
      });
      expect(
        follows(screen.getByRole("heading", { name: YOUR_TIMES }), heading)
      ).toBe(true);

      const answerTo = (label: string) => {
        const term = screen
          .getAllByRole("term")
          .find(({ textContent }) => textContent === label);
        const answer = term?.nextElementSibling;

        expect(answer?.tagName).toBe("DD");

        return answer as HTMLElement;
      };

      expect(answerTo("Student number").textContent).toBe("A0123456X");
      expect(answerTo("Why robotics?").textContent).toBe("I like\nrobots");
      expect(keepsLineBreaks(answerTo("Why robotics?"))).toBe(true);
      expect(answerTo("Dietary needs").textContent).toBe("Vegan, Halal");
      expect(answerTo("Can you drive?").textContent).toBe("No");
      expect(screen.queryByText("Year of study")).toBeNull();
    });

    it("say Yes for a yes", async () => {
      renderBooking({ answers: [{ itemId: driver().id, value: true }] });
      await viewSent();

      await screen.findByRole("heading", { name: "Your answers" });
      screen.getByText("Yes");
    });

    it.each([
      ["none were given", []],
      ["an older server leaves them out", undefined],
    ])("are left out when %s", async (_case, answers) => {
      renderBooking({ answers });

      await viewSent();
      expect(
        screen.queryByRole("heading", { name: "Your answers" })
      ).toBeNull();
    });
  });

  describe("while changing them", () => {
    it("come before the teams and times", async () => {
      renderBooking();
      await startChanging();

      screen.getByRole("heading", { name: "Change your times or answers" });
      screen.getByText("What you save replaces what you gave before.");
      screen.getByText("So we can place you.");

      const who = screen.getByRole("heading", {
        name: "Who would you like to meet?",
      });
      const when = screen.getByRole("heading", { name: "When are you free?" });
      const inOrder = [
        question("textbox", "Student number"),
        screen.getByRole("heading", { name: "About you" }),
        question("textbox", "Why robotics?"),
        question("radiogroup", "Can you drive?"),
        who,
        when,
      ];
      expect(
        inOrder.every((element, index) => {
          const before = inOrder[index - 1];

          return before === undefined || follows(before, element);
        })
      ).toBe(true);
      expect(who.textContent).toBe("1Who would you like to meet?");
      expect(when.textContent).toBe("2When are you free?");
    });

    it("show a section's description formatted, muted and small", async () => {
      renderBooking({}, [
        aboutYou({
          description: "**Bring** your\n- [card](https://example.com/card)",
        }),
        motivation(),
      ]);
      await startChanging();

      const shown = getMessage("Bring your\ncard");
      expect(within(shown).getByRole("strong").textContent).toBe("Bring");
      within(shown).getByRole("listitem");
      const link = within(shown).getByRole("link", { name: "card" });
      expect(link.getAttribute("href")).toBe("https://example.com/card");
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.closest("[inert]")).toBeNull();
      expect(shown.closest(".text-muted-foreground")).not.toBeNull();
      expect(shown.closest(".text-sm")).not.toBeNull();
    });

    it("start from the ones saved, and are saved with the times", async () => {
      renderBooking();
      await startChanging();

      const number = question("textbox", "Student number");
      expect(number).toHaveProperty("value", "A0123456X");
      expect(question("textbox", "Why robotics?")).toHaveProperty(
        "value",
        "I like\nrobots"
      );
      expect(isChecked(screen.getByRole("checkbox", { name: "Vegan" }))).toBe(
        true
      );
      expect(isChecked(screen.getByRole("radio", { name: "No" }))).toBe(true);

      fireEvent.change(number, { target: { value: "B7654321Y" } });
      fireEvent.click(screen.getByRole("radio", { name: "Second" }));
      press("Save changes");

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Changes saved");
      });
      expect(calls.changeSlots.mock.calls[0]?.[0]).toEqual({
        token: TOKEN,
        teamIds: [SOFTWARE],
        slotStarts: [TEN],
        answers: [
          { itemId: studentNumber().id, value: "B7654321Y" },
          { itemId: motivation().id, value: "I like\nrobots" },
          { itemId: year().id, value: "Second" },
          { itemId: diet().id, value: ["Vegan", "Halal"] },
          { itemId: driver().id, value: false },
        ],
      });
      await screen.findByRole("heading", { name: "We have your times" });
    });

    it("can be left as they were", async () => {
      renderBooking();
      await startChanging();

      press("Keep what I have");

      await screen.findByRole("heading", { name: "We have your times" });
      expect(calls.changeSlots).not.toHaveBeenCalled();
    });

    it("must cover the required questions", async () => {
      renderBooking({ answers: [] }, [
        studentNumber(),
        aboutYou(),
        year({ required: true }),
      ]);
      await startChanging();

      press("Save changes");

      await screen.findByText(BLANK);
      const choice = question("radiogroup", "Year of study");
      expect(isInvalid(choice)).toBe(true);
      await waitFor(() => {
        expect(hasFocus(choice)).toBe(true);
      });
      expect(calls.changeSlots).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("radio", { name: "Third" }));
      expect(screen.queryByText(BLANK)).toBeNull();
      press("Save changes");

      await waitFor(() => {
        expect(calls.changeSlots.mock.calls[0]?.[0]).toMatchObject({
          answers: [{ itemId: year().id, value: "Third" }],
        });
      });
    });
  });

  it("must fit their format before they are saved again", async () => {
    renderBooking({}, [studentNumber({ pattern: STUDENT_PATTERN })]);
    await startChanging();
    const number = question("textbox", "Student number");
    fireEvent.change(number, { target: { value: "12345" } });

    press("Save changes");

    await screen.findByText("Enter it like A0000000A");
    expect(isInvalid(number)).toBe(true);
    await waitFor(() => {
      expect(document.activeElement).toBe(number);
    });
    expect(calls.changeSlots).not.toHaveBeenCalled();

    fireEvent.change(number, { target: { value: "B7654321Y" } });
    press("Save changes");
    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toMatchObject({
        answers: [{ itemId: studentNumber().id, value: "B7654321Y" }],
      });
    });
  });

  it("are asked of an invited guest, going to the first problem each time", async () => {
    renderBooking(
      { answers: [], name: "", slotStarts: [], status: "invited" },
      [studentNumber({ required: true })]
    );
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

    fireEvent.click(time);
    press("Save changes");
    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toEqual({
        token: TOKEN,
        name: "Grace Hopper",
        teamIds: [SOFTWARE],
        slotStarts: [TEN],
        answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
      });
    });
  });

  it("show one of the guest's own as Other, and save it again", async () => {
    const answers: FormAnswer[] = [
      { itemId: year().id, value: "Exchange" },
      { itemId: diet().id, value: ["Vegan", "Kosher"] },
    ];
    renderBooking({ answers }, [
      year({ allowOther: true }),
      diet({ allowOther: true }),
    ]);
    await startChanging();

    expect(isChecked(screen.getByRole("radio", { name: "Other" }))).toBe(true);
    expect(isChecked(screen.getByRole("checkbox", { name: "Other" }))).toBe(
      true
    );
    expect(
      screen.getByRole("textbox", { name: "Other answer to Year of study" })
    ).toHaveProperty("value", "Exchange");
    expect(
      screen.getByRole("textbox", { name: "Other answer to Dietary needs" })
    ).toHaveProperty("value", "Kosher");
    press("Save changes");

    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toMatchObject({ answers });
    });
  });

  it("are saved with new times when no meeting fitted", async () => {
    renderBooking({ status: "unassigned" });

    await screen.findByRole("heading", { name: "Choose new times" });
    await screen.findByRole("button", { name: TEN_LABEL });
    press("Save changes");

    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toMatchObject({
        answers: ANSWERS,
      });
    });
  });

  it("are not shown once the meeting is sent", async () => {
    renderBooking({
      meeting: {
        endsAt: new Date("2027-01-09T02:30:00Z"),
        format: "online",
        meetUrl: null,
        onOrganiserCalendar: false,
        roomName: null,
        startsAt: TEN,
      },
      status: "sent",
    });

    await screen.findByRole("heading", { name: "Your meeting is ready" });
    expect(screen.queryByRole("heading", { name: "Your answers" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Change times or answers" })
    ).toBeNull();
  });
});
