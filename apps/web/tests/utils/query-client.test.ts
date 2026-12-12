import { beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryClient } from "@/utils/query-client";

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));

vi.mock("sonner", () => ({ toast: { error: toastError } }));

describe("createQueryClient", () => {
  beforeEach(() => {
    toastError.mockReset();
  });

  it("explains a failed load in plain words and offers to try again", async () => {
    const queryClient = createQueryClient();

    await queryClient
      .fetchQuery({
        queryKey: ["event", "get"],
        queryFn: () => {
          throw new Error("[event] Event not found");
        },
        retry: false,
      })
      .catch(() => undefined);

    expect(toastError).toHaveBeenCalledWith("Event not found", {
      action: { label: "Try again", onClick: expect.any(Function) },
    });
  });

  it("leaves the message to a query that shows its own error", async () => {
    const queryClient = createQueryClient();

    await queryClient
      .fetchQuery({
        queryKey: ["eventMember", "acceptInvite"],
        queryFn: () => {
          throw new Error("[event-member] Invitation not found");
        },
        meta: { showsOwnError: true },
        retry: false,
      })
      .catch(() => undefined);

    expect(toastError).not.toHaveBeenCalled();
  });
});
