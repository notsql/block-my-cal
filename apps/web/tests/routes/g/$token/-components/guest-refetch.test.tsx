import type { FormItem } from "@bmc/models/form-item";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GuestBookingLoader } from "@/routes/g/$token/-components/guest-booking-loader";
import { createQueryClient } from "@/utils/query-client";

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
import {
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import { question } from "../../../../components/booking/question-queries";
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

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => "Asia/Singapore",
}));

const TOKEN = "tok_abc";
const TEN = new Date("2027-01-09T02:00:00Z");
const HALF_TEN = new Date("2027-01-09T02:30:00Z");
const HALF_TEN_LABEL = "Sat 09/01, 10:30 to 11:00";

const bookingWith = (form: FormItem[]) => ({
  answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
  email: "grace@example.com",
  event: publicEventFixture({ form }),
  eventName: "Robotics Society Recruitment",
  meeting: null,
  name: "Grace Hopper",
  publicSlug: SLUG,
  slotStarts: [TEN],
  status: "submitted",
  teamIds: [SOFTWARE],
});

const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

// Types a new student number and picks a second time, on top of what was saved.
const changeAnswers = async (form: FormItem[]) => {
  calls.getMine.mockResolvedValue(bookingWith(form));
  const queryClient = createQueryClient();
  renderWithRouter(<GuestBookingLoader token={TOKEN} />, "/", queryClient);
  fireEvent.click(
    await screen.findByRole("button", { name: "Change times or answers" })
  );
  fireEvent.change(question("textbox", "Student number"), {
    target: { value: "B7654321Y" },
  });
  fireEvent.click(await screen.findByRole("button", { name: HALF_TEN_LABEL }));

  return queryClient;
};

describe("a booking that is fetched again while it is changed", () => {
  beforeEach(() => {
    resetCalls();
    calls.slots.mockResolvedValue([TEN, HALF_TEN]);
    toast.error.mockReset();
  });

  it.each([
    ["the connection drops", new TypeError("Failed to fetch")],
    ["the server fails", refusal("INTERNAL_SERVER_ERROR", "Something broke")],
    ["the link is refused", refusal("NOT_FOUND", "This link is not valid")],
  ])("keeps what the guest typed when %s", async (_case, error) => {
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
    press("Save changes");
    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toMatchObject({
        answers: [{ itemId: studentNumber().id, value: "B7654321Y" }],
        slotStarts: [TEN, HALF_TEN],
      });
    });
  });

  it("shows the form's new questions when the answers are refused", async () => {
    await changeAnswers([studentNumber(), diet()]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Vegan" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Halal" }));
    calls.changeSlots.mockRejectedValueOnce(
      refusal("BAD_REQUEST", "Answer the required questions")
    );
    calls.getMine.mockResolvedValue(
      bookingWith([
        studentNumber(),
        diet({ options: ["Halal", "No nuts"] }),
        motivation({ required: true }),
      ])
    );

    press("Save changes");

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
    press("Save changes");

    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[1]?.[0]).toEqual({
        answers: [
          { itemId: studentNumber().id, value: "B7654321Y" },
          { itemId: diet().id, value: ["Halal"] },
          { itemId: motivation().id, value: "Robots" },
        ],
        slotStarts: [TEN, HALF_TEN],
        teamIds: [SOFTWARE],
        token: TOKEN,
      });
    });
  });
});
