import type { AppRouterClient } from "@bmc/api/router";

export type Guest = Awaited<
  ReturnType<AppRouterClient["guest"]["list"]>
>[number];
