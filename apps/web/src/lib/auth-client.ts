import { PREFERENCE_FIELDS } from "@bmc/models/user";
import {
  emailOTPClient,
  inferAdditionalFields,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { ENV } from "@/env";

export const authClient = createAuthClient({
  baseURL: ENV.VITE_SERVER_URL,
  plugins: [
    emailOTPClient(),
    inferAdditionalFields({ user: PREFERENCE_FIELDS }),
  ],
});
