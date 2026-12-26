import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

// Edge to edge on a phone. From md up, a bordered box, or with `plain` only the lines between rows.
export const SettingsList = ({
  children,
  plain = false,
}: {
  children: ReactNode;
  plain?: boolean;
}) => (
  <ul
    className={cn(
      "group/settings-list -mx-5 flex flex-col border-y sm:-mx-8 md:mx-0",
      plain ? "md:border-y-0" : "md:rounded-xl md:border"
    )}
    data-plain={plain || undefined}
  >
    {children}
  </ul>
);
