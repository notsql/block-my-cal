import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { forgetAccount } from "@/lib/session";
import { Devices } from "@/routes/_auth/settings/-components/devices";

import { answersWith, refusesWith } from "../../../../auth-answers";
import { neverSettles } from "../../../../cached-list";
import { renderWithPreferences } from "../../../../render-with-preferences";
import { renderWithRouter } from "../../../../render-with-router";
import {
  queryClientWithoutRetries,
  sessionFixture,
  stubLocalTimeZone,
  THIS_SESSION,
  UNREACHABLE,
} from "../../../../settings-fixtures";

const { toastError, toastSuccess } = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { listSessions: vi.fn(), revokeOtherSessions: vi.fn() },
}));

const FAILED = "We couldn't load your devices.";
const SIGN_IN_AGAIN = "Sign in again to see your other devices.";
const SIGN_OUT_OTHERS = "Sign out other devices";
const SHOW_FEWER = "Show fewer";
const TOGGLE = /^Show (?:all|fewer)/u;
const LAST_ACTIVE = /^Last active/u;
const IP_ADDRESS = /203\.0\.113/u;

const listSessions = vi.mocked(authClient.listSessions);
const revokeOtherSessions = vi.mocked(authClient.revokeOtherSessions);

const notFresh = refusesWith({
  code: "SESSION_NOT_FRESH",
  message: "Session is not fresh",
  status: 403,
});

const thisDevice = sessionFixture();
const older = sessionFixture({
  id: "ses_older",
  token: "token-older",
  updatedAt: new Date("2027-01-02T00:00:00Z"),
  userAgent: null,
});
const newer = sessionFixture({
  id: "ses_newer",
  token: "token-newer",
  updatedAt: new Date("2027-01-09T02:30:00Z"),
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0",
});
const expired = sessionFixture({
  id: "ses_expired",
  token: "token-expired",
  expiresAt: new Date("2020-01-01T00:00:00Z"),
  updatedAt: new Date("2019-12-31T00:00:00Z"),
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64; rv:70.0) Gecko/20100101 Firefox/70.0",
});

const oldest = sessionFixture({
  id: "ses_oldest",
  token: "token-oldest",
  updatedAt: new Date("2027-01-01T00:00:00Z"),
  userAgent: null,
});
const newest = sessionFixture({
  id: "ses_newest",
  token: "token-newest",
  updatedAt: new Date("2027-01-10T00:00:00Z"),
  userAgent: null,
});

const THIS_ACTIVE = "Last active 08/01/2027 18:05";
const NEWEST_ACTIVE = "Last active 10/01/2027 08:00";
const NEWER_ACTIVE = "Last active 09/01/2027 10:30";
const OLDER_ACTIVE = "Last active 02/01/2027 08:00";
const OLDEST_ACTIVE = "Last active 01/01/2027 08:00";

const listedTimes = () =>
  screen
    .getAllByRole("listitem")
    .map((item) => within(item).getByText(LAST_ACTIVE).textContent);

const renderDevices = (queryClient = queryClientWithoutRetries()) =>
  renderWithRouter(
    <Devices sessionId={THIS_SESSION} />,
    "/settings",
    queryClient
  );

const askToSignOutOthers = async () => {
  fireEvent.click(await screen.findByRole("button", { name: SIGN_OUT_OTHERS }));

  return await screen.findByRole("alertdialog", {
    name: "Sign out other devices?",
  });
};

const confirm = (dialog: HTMLElement) => {
  fireEvent.click(
    within(dialog).getByRole("button", { name: SIGN_OUT_OTHERS })
  );
};

beforeEach(() => {
  stubLocalTimeZone("Asia/Singapore");
  toastError.mockReset();
  toastSuccess.mockReset();
  listSessions
    .mockReset()
    .mockImplementation(answersWith([older, expired, newer, thisDevice]));
  revokeOtherSessions
    .mockReset()
    .mockImplementation(answersWith({ status: true }));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Devices", () => {
  it("lists this device first, then the others by when they were last active", async () => {
    renderDevices();

    const items = await screen.findAllByRole("listitem");

    expect(items).toHaveLength(3);
    const [first, second, third] = items.map((item) => within(item));
    first?.getByText("Chrome on macOS");
    first?.getByText("This device");
    first?.getByText("Last active 08/01/2027 18:05");
    second?.getByText("Firefox on Windows");
    second?.getByText("Last active 09/01/2027 10:30");
    third?.getByText("Unknown device");
    third?.getByText("Last active 02/01/2027 08:00");
    expect(screen.getAllByText("This device")).toHaveLength(1);
    expect(screen.queryByText(IP_ADDRESS)).toBeNull();
    expect(screen.queryByRole("button", { name: TOGGLE })).toBeNull();
  });

  it.each([
    {
      count: 4,
      sessions: [older, expired, newer, thisDevice, newest],
      all: [THIS_ACTIVE, NEWEST_ACTIVE, NEWER_ACTIVE, OLDER_ACTIVE],
    },
    {
      count: 5,
      sessions: [oldest, older, expired, newer, thisDevice, newest],
      all: [
        THIS_ACTIVE,
        NEWEST_ACTIVE,
        NEWER_ACTIVE,
        OLDER_ACTIVE,
        OLDEST_ACTIVE,
      ],
    },
  ])(
    "lists the first three of $count live devices until asked for all of them",
    async ({ count, sessions, all }) => {
      const showAll = `Show all ${count} devices`;
      const firstThree = [THIS_ACTIVE, NEWEST_ACTIVE, NEWER_ACTIVE];
      listSessions.mockImplementation(answersWith(sessions));
      renderDevices();

      const toggle = await screen.findByRole("button", { name: showAll });
      expect(listedTimes()).toEqual(firstThree);
      screen.getByRole("button", { name: SIGN_OUT_OTHERS });

      fireEvent.click(toggle);

      const fewer = await screen.findByRole("button", { name: SHOW_FEWER });
      expect(listedTimes()).toEqual(all);
      expect(screen.queryByRole("button", { name: showAll })).toBeNull();
      screen.getByRole("button", { name: SIGN_OUT_OTHERS });

      fireEvent.click(fewer);

      await screen.findByRole("button", { name: showAll });
      expect(listedTimes()).toEqual(firstThree);
      expect(screen.queryByRole("button", { name: SHOW_FEWER })).toBeNull();
      screen.getByRole("button", { name: SIGN_OUT_OTHERS });
    }
  );

  it.each([
    { name: "three listed", expanded: false },
    { name: "all listed", expanded: true },
  ])(
    "drops the toggle once signing the others out from $name leaves three",
    async ({ expanded }) => {
      listSessions.mockImplementation(
        answersWith([oldest, older, newer, thisDevice])
      );
      revokeOtherSessions.mockImplementation((async () => {
        listSessions.mockImplementation(
          answersWith([oldest, older, thisDevice])
        );

        return await Promise.resolve({ data: { status: true }, error: null });
      }) as never);
      renderDevices();
      const toggle = await screen.findByRole("button", {
        name: "Show all 4 devices",
      });
      if (expanded) {
        fireEvent.click(toggle);
        await screen.findByRole("button", { name: SHOW_FEWER });
      }

      confirm(await askToSignOutOthers());

      await waitFor(() => {
        expect(listedTimes()).toEqual([
          THIS_ACTIVE,
          OLDER_ACTIVE,
          OLDEST_ACTIVE,
        ]);
      });
      expect(
        screen.queryByRole("button", { name: TOGGLE, hidden: true })
      ).toBeNull();
    }
  );

  it("writes when each was active the way the person chose", async () => {
    renderWithPreferences(<Devices sessionId={THIS_SESSION} />, {
      dateFormat: "mdy",
      timeFormat: "12h",
    });

    await screen.findByText("Last active 01/08/2027 6:05 pm");
  });

  it.each([
    { name: "this device alone", sessions: [thisDevice] },
    { name: "only an expired one besides", sessions: [thisDevice, expired] },
  ])("offers no signing out with $name", async ({ sessions }) => {
    listSessions.mockImplementation(answersWith(sessions));
    renderDevices();

    await screen.findByText("This device");

    expect(screen.queryByRole("button", { name: SIGN_OUT_OTHERS })).toBeNull();
  });

  it("asks before signing the others out, and does nothing on Cancel", async () => {
    renderDevices();

    const dialog = await askToSignOutOthers();
    within(dialog).getByText(
      "You'll stay signed in here. Other devices can take up to 5 minutes to be signed out."
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(revokeOtherSessions).not.toHaveBeenCalled();
  });

  it("signs the others out, says so and shows the list again", async () => {
    revokeOtherSessions.mockImplementation((async () => {
      listSessions.mockImplementation(answersWith([thisDevice]));

      return await Promise.resolve({ data: { status: true }, error: null });
    }) as never);
    renderDevices();

    confirm(await askToSignOutOthers());

    await waitFor(() => {
      expect(toastSuccess.mock.calls[0]?.[0]).toBe("Other devices signed out");
    });
    await waitFor(() => {
      expect(screen.getAllByRole("listitem")).toHaveLength(1);
    });
    expect(revokeOtherSessions).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: SIGN_OUT_OTHERS })
      ).toBeNull();
    });
  });

  it.each([
    {
      name: "the server's reason",
      answer: refusesWith({ message: "Not allowed", status: 400 }),
      message: "Not allowed",
    },
    {
      name: "a plain message when the request fails",
      answer: (() => Promise.reject(new TypeError("Failed to fetch"))) as never,
      message: UNREACHABLE,
    },
  ])(
    "shows $name in a toast when signing out fails",
    async ({ answer, message }) => {
      revokeOtherSessions.mockImplementation(answer);
      renderDevices();

      confirm(await askToSignOutOthers());

      await waitFor(() => {
        expect(toastError.mock.calls.map(([text]) => text)).toEqual([message]);
      });
      expect(toastSuccess).not.toHaveBeenCalled();
    }
  );

  // Better Auth lists sessions only for a day after signing in.
  it("asks for a new sign-in to see the list, and still signs the others out", async () => {
    listSessions.mockImplementation(notFresh);
    renderDevices();

    await screen.findByText(SIGN_IN_AGAIN);
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
    confirm(await askToSignOutOthers());

    await waitFor(() => {
      expect(toastSuccess.mock.calls[0]?.[0]).toBe("Other devices signed out");
    });
    expect(revokeOtherSessions).toHaveBeenCalledOnce();
  });

  it("shows a skeleton while loading", async () => {
    listSessions.mockImplementation(neverSettles as never);
    const { container } = renderDevices();

    await waitFor(() => {
      expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull();
    });
  });

  it.each([
    {
      name: "is refused",
      answer: refusesWith({ code: "FORBIDDEN", status: 403 }),
    },
    {
      name: "never gets through",
      answer: (() => Promise.reject(new TypeError("Failed to fetch"))) as never,
    },
  ])(
    "offers another try when loading $name, without a toast as well",
    async ({ answer }) => {
      listSessions.mockImplementationOnce(answer);
      renderDevices();

      await screen.findByText(FAILED);
      expect(screen.queryByText(SIGN_IN_AGAIN)).toBeNull();
      expect(toastError).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));

      await screen.findByText("This device");
      expect(screen.queryByText(FAILED)).toBeNull();
    }
  );

  it("is forgotten on signing out", async () => {
    const queryClient = queryClientWithoutRetries();
    const { unmount } = renderDevices(queryClient);
    await screen.findByText("Firefox on Windows");
    unmount();

    forgetAccount(queryClient);
    listSessions.mockImplementation(neverSettles as never);
    const { container } = renderDevices(queryClient);

    await waitFor(() => {
      expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull();
    });
    expect(screen.queryByText("Firefox on Windows")).toBeNull();
  });
});
