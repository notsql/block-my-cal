import { cn } from "@bmc/ui/lib/utils";
import type { TeamName } from "./glimpse-data";
import { TeamTone } from "./glimpse-data";

export const SketchTeamDots = ({ teams }: { teams: TeamName[] }) => (
  <span className="inline-flex items-center gap-1">
    {teams.map((team) => (
      <span className={cn("size-2 rounded-full", TeamTone[team])} key={team} />
    ))}
  </span>
);
