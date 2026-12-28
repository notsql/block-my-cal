import type { FormItem } from "@bmc/models/form-item";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  diet,
  motivation,
  studentNumber,
} from "../../../../components/booking/form-fixture";
import {
  calls,
  refusal,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import { publicEventFixture } from "../../../../components/booking/public-event-fixture";
import { question } from "../../../../components/booking/question-queries";
import {
  guestBookingFixture,
  openGuestPage,
  press,
  TOKEN,
} from "../guest-page";

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

const bookingWith = (form: FormItem[]) =>
  guestBookingFixture({
    answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
    event: publicEventFixture({ form }),
  });

// Types a new student number over the one that was saved.
const changeAnswers = async (form: FormItem[]) => {
  calls.getMine.mockResolvedValue(bookingWith(form));
  const { queryClient } = await openGuestPage("/answers");
  fireEvent.click(await screen.findByRole("button", { name: "Edit answers" }));
  fireEvent.change(question("textbox", "Student number"), {
    target: { value: "B7654321Y" },
  });

  return queryClient;
};

describe("answers that are fetched again while they are changed", () => {
  beforeEach(() => {
    resetCalls();
    toast.error.mockReset();
  });

  it.each([
    ["the connection drops", new TypeError("Failed to fetch")],
    ["the link is refused", refusal("NOT_FOUND", "This link is not valid")],
  ])("keep what the guest typed when %s", async (_case, error) => {
    const queryClient = await changeAnswers([studentNumber()]);
    calls.getMine.mockRejectedValue(error);

    await act(async () => {
      await queryClient.invalidateQueries();
    });
    // Queries tell the page of a failure a moment after they settle.
    await waitFor(() => {
      expect(
        queryClient
          .getQueryCache()
          .getAll()
          .some(({ state }) => state.status === "error")
      ).toBe(true);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(question("textbox", "Student number")).toHaveProperty(
      "value",
      "B7654321Y"
    );
    press("Save");
    await waitFor(() => {
      expect(calls.changeAnswers.mock.calls[0]?.[0]).toEqual({
        answers: [{ itemId: studentNumber().id, value: "B7654321Y" }],
        token: TOKEN,
      });
    });
  });

  it("show the form's new questions when they are refused", async () => {
    await changeAnswers([studentNumber(), diet()]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Vegan" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Halal" }));
    calls.changeAnswers.mockRejectedValueOnce(
      refusal("BAD_REQUEST", "Answer the required questions")
    );
    calls.getMine.mockResolvedValue(
      bookingWith([
        studentNumber(),
        diet({ options: ["Halal", "No nuts"] }),
        motivation({ required: true }),
      ])
    );

    press("Save");

    await waitFor(() => {
      question("textbox", "Why robotics?");
    });
    expect(toast.error.mock.calls[0]?.[0]).toBe(
      "Answer the required questions"
    );
    expect(question("textbox", "Student number")).toHaveProperty(
      "value",
      "B7654321Y"
    );
    expect(screen.queryByRole("checkbox", { name: "Vegan" })).toBeNull();
    screen.getByRole("checkbox", { checked: true, name: "Halal" });

    fireEvent.change(question("textbox", "Why robotics?"), {
      target: { value: "Robots" },
    });
    press("Save");

    await waitFor(() => {
      expect(calls.changeAnswers.mock.calls[1]?.[0]).toEqual({
        answers: [
          { itemId: studentNumber().id, value: "B7654321Y" },
          { itemId: diet().id, value: ["Halal"] },
          { itemId: motivation().id, value: "Robots" },
        ],
        token: TOKEN,
      });
    });
  });
});
