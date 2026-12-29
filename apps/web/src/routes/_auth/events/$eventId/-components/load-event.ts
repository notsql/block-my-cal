import type { QueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "./event-detail";

// For loaders, which share one request. Null if it can't be loaded, which the page itself reports.
export const loadEvent = async (
  queryClient: QueryClient,
  eventId: string
): Promise<EventDetail | null> =>
  await queryClient
    .ensureQueryData({
      ...orpc.event.get.queryOptions({ input: { eventId } }),
      meta: { isEarly: true },
    })
    .catch(() => null);
