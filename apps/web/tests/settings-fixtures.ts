import { screen } from "@testing-library/react";
import { vi } from "vitest";

import { createQueryClient } from "@/utils/query-client";

export const UNREACHABLE =
  "We couldn't reach notcal. Check your connection and try again.";

export const THIS_SESSION = "ses_this";

const CHROME_ON_MACOS =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

// What Better Auth's client gives for one session; its dates are already Dates.
export const sessionFixture = (overrides: object = {}) => ({
  createdAt: new Date("2027-01-01T00:00:00Z"),
  expiresAt: new Date("2099-01-01T00:00:00Z"),
  id: THIS_SESSION,
  ipAddress: "203.0.113.7",
  token: "token-this",
  updatedAt: new Date("2027-01-08T10:05:00Z"),
  userAgent: CHROME_ON_MACOS,
  userId: "user-ada",
  ...overrides,
});

export const accountFixture = (providerId: string) => ({
  accountId: `${providerId}-1`,
  createdAt: new Date("2027-01-01T00:00:00Z"),
  id: `acc_${providerId}`,
  providerId,
  scopes: [],
  updatedAt: new Date("2027-01-01T00:00:00Z"),
  userId: "user-ada",
});

// The app's own query client, without the wait between tries.
export const queryClientWithoutRetries = () => {
  const queryClient = createQueryClient();
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({
    ...defaults,
    queries: { ...defaults.queries, retry: false },
  });

  return queryClient;
};

// The person's own zone. Undone by vi.restoreAllMocks().
export const stubLocalTimeZone = (timeZone: string): void => {
  const options = new Intl.DateTimeFormat("en-GB").resolvedOptions();

  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
    ...options,
    timeZone,
  });
};

export const isDisabled = (element: HTMLElement): boolean =>
  element.hasAttribute("disabled") ||
  element.getAttribute("aria-disabled") === "true";

export const select = (name: string) => screen.findByRole("combobox", { name });
