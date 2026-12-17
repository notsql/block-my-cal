import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ScheduleAllButton } from "@/routes/_auth/events/$eventId/-components/schedule/schedule-all-button";
import { renderWithRouter } from "../../../../../../render-with-router";

const { calls, toast } = vi.hoisted(() => ({
  calls: { scheduleAll: vi.fn() },
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock("sonner", () => ({ toast }));

vi.mock("@/utils/orpc", () => {
  const key = (name: string) => ({ key: () => [name] });

  return {
    orpc: {
      meeting: {
        scheduleAll: {
          mutationOptions: (options: object) => ({
            ...options,
            mutationFn: calls.scheduleAll,
          }),
        },
        list: key("meeting.list"),
        listMine: key("meeting.listMine"),
      },
      guest: { list: key("guest.list") },
      meetingEdit: { options: key("meetingEdit.options") },
    },
  };
});

describe("ScheduleAllButton", () => {
  it("tells the organiser that guests it could not place have been emailed", async () => {
    calls.scheduleAll.mockResolvedValue({ scheduled: 1, unplaced: 2 });
    renderWithRouter(<ScheduleAllButton eventId="evt_1" waiting={3} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Schedule 3 waiting guests" })
    );

    await waitFor(() => {
      expect(toast.warning).toHaveBeenCalledWith(
        "Drafted meetings for 1 guest",
        {
          description:
            "2 guests couldn't be placed: none of their times are free any more. They've been emailed.",
        }
      );
    });
  });
});
