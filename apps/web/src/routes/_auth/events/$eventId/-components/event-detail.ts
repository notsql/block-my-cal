import type { AppRouterClient } from "@bmc/api/router";

export type EventDetail = Awaited<ReturnType<AppRouterClient["event"]["get"]>>;

export type EventDashboardData = Awaited<
  ReturnType<AppRouterClient["event"]["dashboard"]>
>;
