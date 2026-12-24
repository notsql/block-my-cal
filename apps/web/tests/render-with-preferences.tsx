import type { Preferences } from "@bmc/models/user";
import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import type { ReactNode } from "react";

import { FormatProvider } from "@/components/format-provider";

import { renderWithRouter } from "./render-with-router";

// Renders a signed-in screen's component as somebody with these preferences sees it.
export const renderWithPreferences = (
  ui: ReactNode,
  preferences: Partial<Preferences>
) =>
  renderWithRouter(
    <FormatProvider preferences={{ ...DEFAULT_PREFERENCES, ...preferences }}>
      {ui}
    </FormatProvider>
  );
