import { Badge } from "@bmc/ui/components/badge";
import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import type { TeamName } from "./glimpse-data";
import { GLIMPSE_DAYS, GLIMPSE_EVENT, TeamTone } from "./glimpse-data";

const CHOSEN_TEAMS: TeamName[] = ["Design", "Engineering"];

// A guest's booking page on a phone, drawn at a fixed scale for the landing page.
export const PhoneBooking = () => {
  const picked = GLIMPSE_DAYS.flatMap((day) => day.slots).filter(
    (slot) => slot.picked
  ).length;

  return (
    <div className="bg-foreground rounded-4xl p-2 shadow-2xl">
      <div className="bg-background flex h-full flex-col overflow-hidden rounded-3xl">
        <div className="flex flex-col gap-1 px-4 pt-5 pb-3">
          <span className="text-muted-foreground text-xs">{GLIMPSE_EVENT}</span>
          <span className="text-base leading-tight font-semibold">
            Book your interview
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 px-4 pb-3">
          {CHOSEN_TEAMS.map((team) => (
            <Badge key={team} variant="outline">
              <span className={cn("size-1.5 rounded-full", TeamTone[team])} />
              {team}
            </Badge>
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-3 border-t px-4 py-3">
          {GLIMPSE_DAYS.map((day) => (
            <div className="flex flex-col gap-1.5" key={day.label}>
              <span className="text-muted-foreground text-xs font-medium">
                {day.label}
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {day.slots.map((slot) => (
                  <Button
                    className="tabular-nums"
                    key={slot.time}
                    size="sm"
                    variant={slot.picked ? "default" : "outline"}
                  >
                    {slot.time}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t p-3">
          <Button className="w-full" size="sm">
            Submit {picked} slots
          </Button>
        </div>
      </div>
    </div>
  );
};
