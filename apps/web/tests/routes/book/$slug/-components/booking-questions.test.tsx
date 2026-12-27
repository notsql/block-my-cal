import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  aboutYou,
  diet,
  driver,
  experience,
  logistics,
  motivation,
  STUDENT_PATTERN,
  studentNumber,
  withoutPattern,
  year,
} from "../../../../components/booking/form-fixture";
import {
  calls,
  refusal,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import { getMessage } from "../../../../components/booking/message-queries";
import {
  publicEventFixture,
  SLUG,
} from "../../../../components/booking/public-event-fixture";
import {
  follows,
  hasFocus,
  isChecked,
  isInvalid,
  queryQuestion,
  question,
} from "../../../../components/booking/question-queries";
import {
  atStep,
  backTo,
  book,
  currentStep,
  emailField,
  fillDetails,
  nextTo,
  pickTen,
  press,
  renderBooking,
  TEN,
  TEN_LABEL,
  type,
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

const BLANK = "Answer this question";
const FORMAT = "Enter it like A0000000A";

const noTeams = (form: ReturnType<typeof studentNumber>[]) =>
  publicEventFixture({ form, teams: [] });

const stepItems = () =>
  within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem");

describe("booking an event with a form", () => {
  beforeEach(() => {
    resetCalls();
  });

  it("asks the first questions after the name and email", async () => {
    await renderBooking(noTeams([studentNumber(), driver()]));

    const number = question("textbox", "Student number");
    expect(follows(emailField(), number)).toBe(true);
    expect(follows(number, question("radiogroup", "Can you drive?"))).toBe(
      true
    );
    screen.getByText("see your name, email, answers and the times you pick", {
      exact: false,
    });
  });

  it("gives each section a step, between the details and who to meet", async () => {
    await renderBooking(
      publicEventFixture({
        form: [
          studentNumber(),
          aboutYou({ description: "So we can place you." }),
          motivation(),
          experience(),
          driver(),
        ],
      })
    );
    expect(queryQuestion("textbox", "Why robotics?")).toBeNull();
    fillDetails();

    await nextTo("About you");
    screen.getByText("So we can place you.");
    question("textbox", "Why robotics?");
    expect(queryQuestion("textbox", "Student number")).toBeNull();
    expect(queryQuestion("radiogroup", "Can you drive?")).toBeNull();
    screen.getByText("Step 2 of 6: About you");

    await nextTo("Experience");
    question("radiogroup", "Can you drive?");
    screen.getByText("Step 3 of 6: Experience");

    await nextTo(WHO);
    await backTo("Experience");
    await backTo("About you");
    await backTo("Your details");
  });

  it("shows a section's description formatted, muted and small", async () => {
    await renderBooking(
      noTeams([
        aboutYou({
          description: "**Bring** your\n- [card](https://example.com/card)",
        }),
      ])
    );
    fillDetails();
    await nextTo("About you");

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

  it("labels a section's step with its title", async () => {
    await renderBooking(publicEventFixture({ form: [aboutYou()] }));

    const steps = screen.getByRole("list", { name: "Steps" });
    expect(
      within(steps)
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent)
    ).toEqual(["Details", "About you", "Who", "Times", "Review"]);
  });

  it("stops at a section with no questions, then goes on to the times", async () => {
    await renderBooking(
      noTeams([aboutYou({ description: "Nothing to fill in here." })])
    );
    fillDetails();

    await nextTo("About you");
    screen.getByText("Nothing to fill in here.");
    await nextTo(WHEN);
  });

  it("moves focus to a section's heading", async () => {
    await renderBooking(noTeams([aboutYou(), motivation()]));
    fillDetails();

    await nextTo("About you");

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: "About you" })
      );
    });
  });

  it("shows name, email and question problems together", async () => {
    await renderBooking(noTeams([studentNumber({ required: true })]));

    press("Next");

    await screen.findByText("Enter your name");
    screen.getByText("Enter an email address like name@example.com");
    screen.getByText(BLANK);
    screen.getByRole("heading", { name: "Your details" });
  });

  it("goes to the first problem on the details, in page order", async () => {
    await renderBooking(noTeams([studentNumber({ required: true })]));
    const number = question("textbox", "Student number");
    const nextFocuses = async (control: HTMLElement) => {
      press("Next");
      await waitFor(() => {
        expect(document.activeElement).toBe(control);
      });
    };

    await nextFocuses(screen.getByLabelText("Name"));
    type(screen.getByLabelText("Name"), "Grace Hopper");
    await nextFocuses(emailField());
    type(emailField(), "grace@example.com");
    await nextFocuses(number);
  });

  it("stays on the details until their questions are answered", async () => {
    await renderBooking(
      noTeams([studentNumber(), year({ required: true }), aboutYou()])
    );
    fillDetails();

    press("Next");

    await screen.findByText(BLANK);
    await waitFor(() => {
      expect(hasFocus(question("radiogroup", "Year of study"))).toBe(true);
    });
    fireEvent.click(screen.getByRole("radio", { name: "Second" }));
    await nextTo("About you");
  });

  it("stays on a section with problems, at the first of them", async () => {
    await renderBooking(
      noTeams([
        aboutYou(),
        studentNumber(),
        motivation({ required: true }),
        diet({ required: true }),
      ])
    );
    fillDetails();
    await nextTo("About you");

    press("Next");

    expect(await screen.findAllByText(BLANK)).toHaveLength(2);
    screen.getByRole("heading", { name: "About you" });
    const reason = question("textbox", "Why robotics?");
    await waitFor(() => {
      expect(document.activeElement).toBe(reason);
    });

    type(reason, "Robots");

    await waitFor(() => {
      expect(screen.getAllByText(BLANK)).toHaveLength(1);
    });
    expect(isInvalid(reason)).toBe(false);
    expect(isInvalid(question("group", "Dietary needs"))).toBe(true);

    fireEvent.click(screen.getByRole("checkbox", { name: "Halal" }));
    await nextTo(WHEN);
  });

  it("stays on the details until an answer fits its format", async () => {
    await renderBooking(
      noTeams([studentNumber({ pattern: STUDENT_PATTERN }), aboutYou()])
    );
    fillDetails();
    const number = question("textbox", "Student number");
    type(number, "12345");

    press("Next");

    await screen.findByText(FORMAT);
    expect(isInvalid(number)).toBe(true);
    await waitFor(() => {
      expect(document.activeElement).toBe(number);
    });

    type(number, "A0123456X");
    await waitFor(() => {
      expect(screen.queryByText(FORMAT)).toBeNull();
    });
    await nextTo("About you");
  });

  it("shows the organiser's own message for an answer that does not fit", async () => {
    await renderBooking(
      noTeams([
        studentNumber({
          pattern: String.raw`(IS|CS)\d{3}`,
          patternMessage: "Enter a course code",
        }),
      ])
    );
    fillDetails();
    type(question("textbox", "Student number"), "IS1234");

    press("Next");

    await screen.findByText("Enter a course code");
    screen.getByRole("heading", { name: "Your details" });

    type(question("textbox", "Student number"), "IS123");
    await nextTo(WHEN);
  });

  it("stays on a section until an answer fits its format", async () => {
    await renderBooking(
      noTeams([aboutYou(), studentNumber({ pattern: STUDENT_PATTERN })])
    );
    fillDetails();
    await nextTo("About you");
    type(question("textbox", "Student number"), "12345");

    press("Next");
    await screen.findByText(FORMAT);
    screen.getByRole("heading", { name: "About you" });

    // It is optional, so blank will do.
    type(question("textbox", "Student number"), "");
    await nextTo(WHEN);
  });

  it("takes any text when an older API sends no format", async () => {
    await renderBooking(noTeams([withoutPattern(studentNumber()), aboutYou()]));
    fillDetails();
    type(question("textbox", "Student number"), "Anything");

    await nextTo("About you");
  });

  it("refuses text that is too long", async () => {
    await renderBooking(noTeams([studentNumber()]));
    fillDetails();
    type(question("textbox", "Student number"), "a".repeat(501));

    press("Next");

    await screen.findByText("Keep it under 500 characters");
    screen.getByRole("heading", { name: "Your details" });
  });

  it("goes back without checking, and keeps every answer", async () => {
    await renderBooking(
      noTeams([
        studentNumber(),
        aboutYou(),
        motivation({ required: true }),
        diet(),
        driver(),
      ])
    );
    fillDetails();
    type(question("textbox", "Student number"), "A0123456X");
    await nextTo("About you");
    fireEvent.click(screen.getByRole("checkbox", { name: "Vegan" }));
    fireEvent.click(screen.getByRole("radio", { name: "No" }));

    await backTo("Your details");

    expect(screen.queryByText(BLANK)).toBeNull();
    expect(question("textbox", "Student number")).toHaveProperty(
      "value",
      "A0123456X"
    );
    await nextTo("About you");
    expect(isChecked(screen.getByRole("checkbox", { name: "Vegan" }))).toBe(
      true
    );
    expect(isChecked(screen.getByRole("radio", { name: "No" }))).toBe(true);
  });

  it("books with the answers given", async () => {
    await renderBooking(
      noTeams([
        studentNumber(),
        year(),
        aboutYou(),
        motivation(),
        diet(),
        driver(),
      ])
    );
    fillDetails();
    type(question("textbox", "Student number"), "A0123456X");
    fireEvent.click(screen.getByRole("radio", { name: "Second" }));
    press("Clear answer to Year of study");
    expect(isChecked(screen.getByRole("radio", { name: "Second" }))).toBe(
      false
    );
    await nextTo("About you");
    fireEvent.click(screen.getByRole("checkbox", { name: "Vegan" }));
    fireEvent.click(screen.getByRole("radio", { name: "No" }));
    await nextTo(WHEN);
    await pickTen();
    await book();

    await atStep("Check your email");
    expect(calls.submit.mock.calls[0]?.[0]).toEqual({
      slug: SLUG,
      name: "Grace Hopper",
      email: "grace@example.com",
      teamIds: [],
      slotStarts: [TEN],
      answers: [
        { itemId: studentNumber().id, value: "A0123456X" },
        { itemId: diet().id, value: ["Vegan"] },
        { itemId: driver().id, value: false },
      ],
    });
  });

  describe("when the organiser changes the form meanwhile", () => {
    it("keeps the guest's section and answers", async () => {
      const { changeEvent } = await renderBooking(
        noTeams([aboutYou(), motivation()])
      );
      fillDetails();
      await nextTo("About you");
      type(question("textbox", "Why robotics?"), "Robots");

      await changeEvent(
        noTeams([experience(), driver(), aboutYou(), motivation(), diet()])
      );

      // The question added shows that the change has arrived.
      await waitFor(() => {
        question("group", "Dietary needs");
      });
      screen.getByRole("heading", { name: "About you" });
      expect(currentStep()).toBe("About you");
      expect(question("textbox", "Why robotics?")).toHaveProperty(
        "value",
        "Robots"
      );
      await backTo("Experience");
      await backTo("Your details");
      expect(emailField()).toHaveProperty("value", "grace@example.com");
    });

    it("keeps the guest at the times, with their picks", async () => {
      const { changeEvent } = await renderBooking(noTeams([]));
      fillDetails();
      await nextTo(WHEN);
      await pickTen();

      await changeEvent(noTeams([aboutYou()]));

      await waitFor(() => {
        expect(stepItems()[1]?.textContent).toBe("About you");
      });
      screen.getByRole("heading", { name: WHEN });
      expect(
        screen
          .getByRole("button", { name: TEN_LABEL })
          .getAttribute("aria-pressed")
      ).toBe("true");
    });

    it.each([
      ["the next section", [aboutYou(), logistics()], "Logistics"],
      ["the times", [aboutYou()], WHEN],
    ])(
      "takes a guest whose section is gone to %s",
      async (_case, form, heading) => {
        const { changeEvent } = await renderBooking(
          noTeams([aboutYou(), experience(), driver(), logistics()])
        );
        fillDetails();
        await nextTo("About you");
        await nextTo("Experience");

        await changeEvent(noTeams(form));

        await atStep(heading);
        expect(
          screen.queryByRole("heading", { name: "Experience" })
        ).toBeNull();
      }
    );
  });

  it("keeps what was typed when its format changes", async () => {
    const { changeEvent } = await renderBooking(noTeams([studentNumber()]));
    fillDetails();
    type(question("textbox", "Student number"), "12345");

    // The question added shows that the change has arrived.
    await changeEvent(
      noTeams([studentNumber({ pattern: STUDENT_PATTERN }), driver()])
    );
    await waitFor(() => {
      question("radiogroup", "Can you drive?");
    });

    const number = question("textbox", "Student number");
    expect(number).toHaveProperty("value", "12345");
    press("Next");
    await screen.findByText(FORMAT);
    expect(number).toHaveProperty("value", "12345");
  });

  it("drops only the picks that are no longer options", async () => {
    const { changeEvent } = await renderBooking(noTeams([year(), diet()]));
    fillDetails();
    fireEvent.click(screen.getByRole("radio", { name: "Second" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Vegan" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Halal" }));

    await changeEvent(
      noTeams([
        year({ options: ["First", "Third"] }),
        diet({ options: ["Halal", "No nuts"] }),
      ])
    );
    await waitFor(() => {
      expect(screen.queryByRole("checkbox", { name: "Vegan" })).toBeNull();
    });
    await nextTo(WHEN);
    await pickTen();
    await book();

    await atStep("Check your email");
    expect(calls.submit.mock.calls[0]?.[0]).toMatchObject({
      answers: [{ itemId: diet().id, value: ["Halal"] }],
    });
  });

  it("asks a required question again once its pick is gone", async () => {
    const { changeEvent } = await renderBooking(
      noTeams([year({ required: true })])
    );
    fillDetails();
    fireEvent.click(screen.getByRole("radio", { name: "Second" }));

    await changeEvent(
      noTeams([year({ options: ["First", "Third"], required: true })])
    );
    await waitFor(() => {
      expect(screen.queryByRole("radio", { name: "Second" })).toBeNull();
    });
    press("Next");

    await screen.findByText(BLANK);
    fireEvent.click(screen.getByRole("radio", { name: "Third" }));
    await nextTo(WHEN);
  });

  it.each([
    ["the connection drops", new TypeError("Failed to fetch")],
    ["the event is unpublished", refusal("FORBIDDEN", "Not published yet")],
    ["the event is gone", refusal("NOT_FOUND", "Event not found")],
  ])("keeps the form and answers when %s", async (_case, error) => {
    const { failRefetch } = await renderBooking(
      noTeams([aboutYou(), motivation()])
    );
    fillDetails();
    await nextTo("About you");
    type(question("textbox", "Why robotics?"), "Robots");

    await failRefetch(error);

    expect(calls.getPublic).toHaveBeenCalledTimes(2);
    expect(question("textbox", "Why robotics?")).toHaveProperty(
      "value",
      "Robots"
    );
    await backTo("Your details");
    expect(emailField()).toHaveProperty("value", "grace@example.com");
  });

  it("fetches the form again when its answers are refused", async () => {
    await renderBooking(noTeams([studentNumber()]));
    fillDetails();
    type(question("textbox", "Student number"), "A0123456X");
    await nextTo(WHEN);
    await pickTen();
    calls.submit.mockRejectedValueOnce(
      refusal("BAD_REQUEST", "Answer the required questions")
    );
    calls.getPublic.mockResolvedValue(
      noTeams([studentNumber(), aboutYou(), motivation({ required: true })])
    );

    await book();

    await screen.findByText("Answer the required questions");
    await waitFor(() => {
      expect(calls.getPublic).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(stepItems()[1]?.textContent).toBe("About you");
    });
    screen.getByRole("button", { name: "Book" });
    screen.getByText("Answer the required questions");

    press("Edit times");
    await atStep(WHEN);
    await backTo("About you");
    type(question("textbox", "Why robotics?"), "Robots");
    await nextTo(WHEN);
    await book();

    await atStep("Check your email");
    expect(calls.submit.mock.calls[1]?.[0]).toMatchObject({
      slotStarts: [TEN],
      answers: [
        { itemId: studentNumber().id, value: "A0123456X" },
        { itemId: motivation().id, value: "Robots" },
      ],
    });
  });
});
