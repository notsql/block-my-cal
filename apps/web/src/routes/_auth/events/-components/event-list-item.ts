import type { AppRouterClient } from "@bmc/api/router";

export type EventListItem = Awaited<
  ReturnType<AppRouterClient["event"]["list"]>
>[number];
