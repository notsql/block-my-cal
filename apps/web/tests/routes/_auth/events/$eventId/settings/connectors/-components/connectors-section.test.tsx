import { screen } from "@testing-library/react";
import { describe, it, vi } from "vitest";

import { ConnectorsSection } from "@/routes/_auth/events/$eventId/settings/connectors/-components/connectors-section";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { eventFixture } from "../../../-components/event-fixture";

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      unlinkCalendar: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
        }),
      },
      updateVideo: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
        }),
      },
      unlinkSheet: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
        }),
      },
      get: { key: () => ["event", "get"] },
    },
    connection: {
      list: {
        key: () => ["connection", "list"],
        queryOptions: () => ({
          queryKey: ["connection", "list"],
          queryFn: () => [],
        }),
      },
      unlink: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
        }),
      },
    },
  },
}));

describe("ConnectorsSection", () => {
  it("offers Google Calendar under its own heading", async () => {
    renderWithRouter(<ConnectorsSection event={eventFixture()} />);

    await screen.findByRole("heading", { name: "Connectors" });
    screen.getByRole("button", { name: "Connect Google Calendar" });
  });

  it("offers Outlook Calendar beside Google Calendar", async () => {
    renderWithRouter(<ConnectorsSection event={eventFixture()} />);

    await screen.findByRole("button", { name: "Connect Outlook Calendar" });
  });

  it("offers Google Sheets beside it", async () => {
    renderWithRouter(<ConnectorsSection event={eventFixture()} />);

    await screen.findByRole("button", { name: "Create new sheet" });
    screen.getByRole("button", { name: "Choose existing sheet" });
  });

  it("offers Microsoft Excel beside Google Sheets", async () => {
    renderWithRouter(<ConnectorsSection event={eventFixture()} />);

    await screen.findByRole("button", { name: "Create new workbook" });
  });
});
