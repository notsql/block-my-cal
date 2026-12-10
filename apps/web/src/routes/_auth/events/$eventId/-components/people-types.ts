import type { AppRouterClient } from "@bmc/api/router";

export type Team = Awaited<ReturnType<AppRouterClient["team"]["list"]>>[number];

export type Member = Awaited<
  ReturnType<AppRouterClient["eventMember"]["list"]>
>[number];
