import { SimpleCsrfProtectionHandlerPlugin } from "@orpc/server/plugins";

import type { Context } from "../context";

// A form on another site can POST here without a CORS preflight, but cannot set a custom
// header. Every procedure call must carry `x-csrf-token: orpc`, which the web client adds.
export const csrfProtection = (): SimpleCsrfProtectionHandlerPlugin<Context> =>
  new SimpleCsrfProtectionHandlerPlugin();
