import type { QueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { Route } from "@/routes/login/index";
import { createQueryClient } from "@/utils/query-client";

import { signedInAs } from "../../session-at-navigation";

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn() },
}));

it("asks the server on the sign-in page even while a session is remembered", async () => {
  vi.mocked(authClient.getSession)
    .mockResolvedValueOnce(signedInAs("ada@example.com"))
    .mockResolvedValueOnce({ data: null, error: null } as never);
  const queryClient = createQueryClient();
  const beforeLoad = Route.options.beforeLoad as unknown as (input: {
    context: { queryClient: QueryClient };
    search: object;
  }) => Promise<void>;

  await currentSession(queryClient);
  await beforeLoad({ context: { queryClient }, search: {} });

  expect(authClient.getSession).toHaveBeenCalledTimes(2);
});
