import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DeleteEvent } from "@/routes/_auth/events/$eventId/settings/-components/delete-event";
import { isDisabled } from "../../../../../../is-disabled";
import { pressEnter } from "../../../../../../press-enter";
import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";

const { remove } = vi.hoisted(() => ({ remove: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      delete: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: remove,
        }),
      },
      list: { key: () => ["event", "list"] },
    },
  },
}));

const openDialog = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Delete event" }));

  return await screen.findByRole("alertdialog");
};
const confirmField = () =>
  screen.getByRole<HTMLInputElement>("textbox", {
    name: "Type delete to confirm",
  });
const confirmButton = () =>
  screen.getByRole("button", { name: "Delete Robotics Society Recruitment" });
const type = (value: string) => {
  fireEvent.change(confirmField(), { target: { value } });
};

describe("DeleteEvent", () => {
  beforeEach(() => {
    remove.mockReset().mockResolvedValue(undefined);
  });

  it("deletes only once the organiser has typed delete", async () => {
    const event = eventFixture();
    const { router } = renderWithRouter(<DeleteEvent event={event} />);
    await openDialog();
    expect(isDisabled(confirmButton())).toBe(true);

    type("delet");
    expect(isDisabled(confirmButton())).toBe(true);
    pressEnter(confirmField());
    fireEvent.submit(confirmField());
    expect(remove).not.toHaveBeenCalled();

    type(" Delete ");
    expect(isDisabled(confirmButton())).toBe(false);
    fireEvent.click(confirmButton());

    await waitFor(() => {
      expect(remove).toHaveBeenCalledOnce();
    });
    expect(remove.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/events");
    });
  });

  it("deletes on Enter once delete is typed", async () => {
    renderWithRouter(<DeleteEvent event={eventFixture()} />);
    await openDialog();
    type("delete");

    pressEnter(confirmField());

    await waitFor(() => {
      expect(remove).toHaveBeenCalledOnce();
    });
  });

  it("asks again each time it is opened", async () => {
    renderWithRouter(<DeleteEvent event={eventFixture()} />);
    await openDialog();
    type("delete");
    fireEvent.click(screen.getByRole("button", { name: "Keep event" }));
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    await openDialog();

    expect(confirmField().value).toBe("");
    expect(isDisabled(confirmButton())).toBe(true);
    expect(remove).not.toHaveBeenCalled();
  });

  it("keeps the event when cancelled", async () => {
    renderWithRouter(<DeleteEvent event={eventFixture()} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete event" })
    );
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Keep event" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it("is not offered to hosts", async () => {
    renderWithRouter(<DeleteEvent event={eventFixture({ role: "host" })} />);

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Delete event" })).toBeNull();
    });
  });
});
