import { Tooltip, TooltipContent } from "@bmc/ui/components/tooltip";
import type { ReactNode } from "react";

import type { FreeAt } from "./free-at";

// The one tooltip all the calendar's cells share: each cell is a trigger that hands over who is
// free. `children` is made outside, so opening it or moving it on redraws none of them.
export const EveryoneTooltip = ({ children }: { children: ReactNode }) => (
  // The mouse passes through the popup to the cells it covers.
  <Tooltip disableHoverablePopup>
    {({ payload }) => {
      const freeAt = payload as FreeAt | undefined;

      return (
        <>
          {children}
          {freeAt === undefined ? null : (
            <TooltipContent className="flex-col items-start">
              <p className="font-medium tabular-nums">{freeAt.time}</p>
              <ul aria-label="Free" className="wrap-anywhere">
                {freeAt.people.map(({ id, name }) => (
                  <li key={id}>{name}</li>
                ))}
              </ul>
            </TooltipContent>
          )}
        </>
      );
    }}
  </Tooltip>
);
