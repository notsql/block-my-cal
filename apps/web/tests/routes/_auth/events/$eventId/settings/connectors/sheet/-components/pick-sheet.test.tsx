import { waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { PickSheet } from "@/routes/_auth/events/$eventId/settings/connectors/sheet/-components/pick-sheet";

import { api, resetApi } from "../../../../../../../../api-fake";
import { renderWithRouter } from "../../../../../../../../render-with-router";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../../../api-fake")).apiFake
);

// The real element loads Google's scripts and draws Google's own dialog.
vi.mock("@googleworkspace/drive-picker-element", () => ({}));

vi.mock("@/env", () => ({
  ENV: { VITE_GOOGLE_API_KEY: "api-key-1", VITE_GOOGLE_APP_ID: "123456" },
}));

vi.mock("@/lib/scoped-token", () => ({
  scopedToken: () => Promise.resolve("token-1"),
}));

const EVENT_ID = "evt_01jh0000000000000000000000";

beforeEach(() => {
  resetApi();
});

it("links the sheet the organiser picked, then returns to the connectors", async () => {
  const { container, router } = renderWithRouter(
    <PickSheet eventId={EVENT_ID} />
  );
  const picker = await waitFor(() => {
    const found = container.querySelector("drive-picker");

    if (!found) {
      throw new Error("No picker yet");
    }

    return found;
  });

  picker.dispatchEvent(
    new CustomEvent("picker-picked", {
      detail: { action: "picked", docs: [{ id: "picked-1" }] },
    })
  );

  await waitFor(() => {
    expect(api("connection.link")).toHaveBeenCalledExactlyOnceWith({
      eventId: EVENT_ID,
      kind: "google-sheets",
      spreadsheetId: "picked-1",
    });
  });
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(
      `/events/${EVENT_ID}/settings/connectors`
    );
  });
});
