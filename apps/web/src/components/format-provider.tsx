import type { Preferences } from "@bmc/models/user";
import type { ReactNode } from "react";
import { useMemo } from "react";

import { createFormat } from "@/lib/format";

import { FormatContext } from "./use-format";

export const FormatProvider = ({
  children,
  preferences: { dateFormat, timeFormat, weekStart },
}: {
  children: ReactNode;
  preferences: Preferences;
}) => {
  const format = useMemo(
    () => createFormat({ dateFormat, timeFormat, weekStart }),
    [dateFormat, timeFormat, weekStart]
  );

  return <FormatContext value={format}>{children}</FormatContext>;
};
