import { formatTime } from "@/lib/format";

import { HOUR, START } from "./role-sketch-grid";

export const HostSketch = () => (
  <>
    <span className="bg-team-1 absolute top-1 bottom-1 left-6 w-1.5 rounded-full" />
    <span className="text-muted-foreground absolute top-3 left-11 text-xs">
      Free {formatTime(START)}–{formatTime(START + 3 * HOUR)}
    </span>
  </>
);
