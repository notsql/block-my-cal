import type { AppRouterClient } from "@bmc/api/router";

export type Room = Awaited<ReturnType<AppRouterClient["room"]["list"]>>[number];
