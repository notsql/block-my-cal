import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { click } from "../../../../../click";
import { holdCode, importWithout } from "../../../../../held-code";
import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("@/lib/auth-client", () => {
  const ada = {
    data: {
      session: { id: "ses_this" },
      user: { email: "ada@example.com", id: "user-ada", name: "Ada" },
    },
    error: null,
  };

  return {
    authClient: {
      getSession: () => Promise.resolve(ada),
      useSession: () => ({ ...ada, isPending: false }),
    },
  };
});

const HERE = "@/routes/_auth/events/$eventId/-components";
const SHARE_VIEWS = [
  `${HERE}/share-overview`,
  `${HERE}/share-closing-date`,
  `${HERE}/share-allowed-emails`,
];
const INVITE_FORM = [`${HERE}/collaborators/invite-form`];
const INVITE_GUEST_FORM = [`${HERE}/schedule/invite-guest-form`];
const EVENT = eventFixture({ status: "open" });
const COULD_NOT_LOAD = /^We couldn't load /u;
const TIMEOUT = 20_000;

const dialogs = [
  {
    name: "Share",
    code: SHARE_VIEWS,
    importDialog: async () => {
      const { ShareDialog } = await import(
        "@/routes/_auth/events/$eventId/-components/share-dialog"
      );

      return <ShareDialog event={EVENT} />;
    },
    // Only in what is loaded separately.
    part: "Close bookings",
  },
  {
    name: "Collaborators",
    code: INVITE_FORM,
    importDialog: async () => {
      const { CollaboratorsDialog } = await import(
        "@/routes/_auth/events/$eventId/-components/collaborators/collaborators-dialog"
      );

      return <CollaboratorsDialog eventId={EVENT.id} userId="user-ada" />;
    },
    part: "Send invites",
  },
];

const skeletonIn = (dialog: HTMLElement) =>
  dialog.querySelector("[data-slot=skeleton]");

// The page's code, as somebody finds it who has loaded none of it.
beforeEach(() => {
  vi.resetModules();
  // The fake API starts afresh with it, so that both use the same one.
  vi.doMock(
    "@/utils/orpc",
    async () => (await import("../../../../../api-fake")).apiFake
  );
});

describe.each(dialogs)(
  "the $name dialog, opened before its code has arrived",
  ({ code, importDialog, name, part }) => {
    const openDialog = async () => {
      const ui = await importWithout(importDialog);
      const { FormatProvider } = await import("@/components/format-provider");
      renderWithRouter(
        <FormatProvider preferences={DEFAULT_PREFERENCES}>{ui}</FormatProvider>
      );
      click(await screen.findByRole("button", { name }));

      return await screen.findByRole("dialog", { name });
    };

    it(
      "opens at once with a skeleton, then fills in, keeping focus",
      async () => {
        const held = holdCode(code);

        const dialog = await openDialog();

        expect(skeletonIn(dialog)).not.toBeNull();
        expect(within(dialog).queryByRole("button", { name: part })).toBeNull();
        await waitFor(() => {
          expect(dialog.contains(document.activeElement)).toBe(true);
        });

        await held.arrive();

        await within(dialog).findByRole("button", { name: part });
        await waitFor(() => {
          expect(skeletonIn(dialog)).toBeNull();
        });
        expect(screen.getByRole("dialog", { name })).toBe(dialog);
        expect(dialog.contains(document.activeElement)).toBe(true);
      },
      TIMEOUT
    );

    it(
      "says so when the code can't be fetched, and trying again fills it in",
      async () => {
        const held = holdCode(code);
        const dialog = await openDialog();

        await held.fail();

        const retry = await within(dialog).findByRole("button", {
          name: "Try again",
        });
        within(dialog).getByText(COULD_NOT_LOAD);
        expect(skeletonIn(dialog)).toBeNull();

        held.recover();
        click(retry);
        await held.arrive();

        await within(dialog).findByRole("button", { name: part });
        expect(
          within(dialog).queryByRole("button", { name: "Try again" })
        ).toBeNull();
        expect(screen.getByRole("dialog", { name })).toBe(dialog);
      },
      TIMEOUT
    );
  }
);

describe("an event's page", () => {
  it(
    "fetches the code of its closed dialogs by itself, without waiting for it",
    async () => {
      const codes = [SHARE_VIEWS, INVITE_FORM, INVITE_GUEST_FORM].map(holdCode);
      const { api } = await import("../../../../../api-fake");
      api("event.get").mockResolvedValue(EVENT);
      const { openApp } = await importWithout(
        async () => await import("../../../../../open-app")
      );

      openApp(`/events/${EVENT.id}/responses`);

      await screen.findByRole("heading", { level: 1, name: EVENT.name });
      await screen.findByRole("button", { name: "Invite guest" });
      await waitFor(() => {
        for (const code of codes) {
          expect(code.requests()).toBeGreaterThan(0);
        }
      });
      expect(screen.queryByRole("dialog")).toBeNull();
    },
    TIMEOUT
  );
});
