import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { InviteForm } from "@/routes/_auth/events/$eventId/-components/collaborators/invite-form";

import { pickSelectOption } from "../../../../../../pick-select-option";
import { renderWithRouter } from "../../../../../../render-with-router";
import { calls, resetCalls } from "../people-orpc-mock";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../people-orpc-mock")).orpcMock
);

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("InviteForm", () => {
  beforeEach(resetCalls);

  it("invites a host by default", async () => {
    renderWithRouter(<InviteForm canInviteOrganisers eventId={EVENT_ID} />);

    fireEvent.change(await screen.findByLabelText("Email addresses"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send invites" }));

    await waitFor(() => {
      expect(calls.invite).toHaveBeenCalled();
    });
    expect(calls.invite.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      email: "ada@example.com",
      role: "host",
    });
  });

  it("can invite another organiser", async () => {
    renderWithRouter(<InviteForm canInviteOrganisers eventId={EVENT_ID} />);

    fireEvent.change(await screen.findByLabelText("Email addresses"), {
      target: { value: "grace@example.com" },
    });
    await pickSelectOption("Role", "Organiser");
    fireEvent.click(screen.getByRole("button", { name: "Send invites" }));

    await waitFor(() => {
      expect(calls.invite).toHaveBeenCalled();
    });
    expect(calls.invite.mock.calls[0]?.[0]).toMatchObject({
      role: "organiser",
    });
  });

  it("offers no role to someone who cannot invite organisers", async () => {
    renderWithRouter(
      <InviteForm canInviteOrganisers={false} eventId={EVENT_ID} />
    );

    fireEvent.change(await screen.findByLabelText("Email addresses"), {
      target: { value: "ada@example.com" },
    });
    expect(screen.queryByRole("combobox", { name: "Role" })).toBeNull();
    expect(screen.queryByText("Role")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Send invites" }));

    await waitFor(() => {
      expect(calls.invite).toHaveBeenCalled();
    });
    expect(calls.invite.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      email: "ada@example.com",
      role: "host",
    });
  });

  it("asks for a real email address", async () => {
    renderWithRouter(<InviteForm canInviteOrganisers eventId={EVENT_ID} />);

    fireEvent.change(await screen.findByLabelText("Email addresses"), {
      target: { value: "ada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send invites" }));

    await screen.findByText("Check these addresses: ada");
    expect(calls.invite).not.toHaveBeenCalled();
  });

  it("invites everyone in a pasted list", async () => {
    renderWithRouter(<InviteForm canInviteOrganisers eventId={EVENT_ID} />);

    fireEvent.change(await screen.findByLabelText("Email addresses"), {
      target: {
        value:
          "ada@example.com, Grace@Example.com\nlin@example.com ada@example.com",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send invites" }));

    await waitFor(() => {
      expect(calls.invite).toHaveBeenCalledTimes(3);
    });
    expect(calls.invite.mock.calls.map(([input]) => input.email)).toEqual([
      "ada@example.com",
      "grace@example.com",
      "lin@example.com",
    ]);
  });

  it("keeps the addresses that could not be invited", async () => {
    calls.invite.mockImplementation(({ email }: { email: string }) =>
      email === "grace@example.com"
        ? Promise.reject(
            new Error("[member] This person is already on the event")
          )
        : Promise.resolve({})
    );
    renderWithRouter(<InviteForm canInviteOrganisers eventId={EVENT_ID} />);

    const field = await screen.findByLabelText("Email addresses");
    fireEvent.change(field, {
      target: { value: "ada@example.com, grace@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send invites" }));

    await screen.findByText(
      "grace@example.com: This person is already on the event"
    );
    expect(field).toHaveProperty("value", "grace@example.com");
  });
});
