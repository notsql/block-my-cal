import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeopleSection } from "@/routes/_auth/events/$eventId/hosts/-components/people-section";

import { renderWithRouter } from "../../../../../../render-with-router";
import { calls, resetCalls } from "../../-components/people-orpc-mock";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../-components/people-orpc-mock")).orpcMock
);

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("PeopleSection", () => {
  beforeEach(resetCalls);

  it("invites people from a dialog, not an inline form", async () => {
    renderWithRouter(
      <PeopleSection eventId={EVENT_ID} members={[]} teams={[]} userId="" />
    );

    expect(screen.queryByLabelText("Email addresses")).toBeNull();
    fireEvent.click(
      await screen.findByRole("button", { name: "Invite people" })
    );

    const dialog = await screen.findByRole("dialog", { name: "Invite people" });
    fireEvent.change(within(dialog).getByLabelText("Email addresses"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Send invites" })
    );

    await waitFor(() => {
      expect(calls.invite).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
