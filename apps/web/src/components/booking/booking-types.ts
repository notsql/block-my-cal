import type { AppRouterClient } from "@bmc/api/router";

export type PublicEvent = Awaited<
  ReturnType<AppRouterClient["event"]["getPublic"]>
>;

export type PublicTeam = PublicEvent["teams"][number];
