import { Badge } from "@bmc/ui/components/badge";
import { Button } from "@bmc/ui/components/button";
import { Card } from "@bmc/ui/components/card";
import { Checkbox } from "@bmc/ui/components/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@bmc/ui/components/tabs";

import { DraftState, GLIMPSE_EVENT, GLIMPSE_MEETINGS } from "./glimpse-data";
import { SketchTeamDots } from "./sketch-team-dots";

const BADGE = {
  [DraftState.Draft]: "outline",
  [DraftState.Sent]: "default",
  [DraftState.Accepted]: "secondary",
} as const;

const TABS = ["Dashboard", "Meetings", "People", "Availability"];
const ACTIVE_TAB = "Meetings";

// The organiser's meetings screen, drawn at a fixed scale for the landing page.
export const DraftsWindow = () => {
  const drafts = GLIMPSE_MEETINGS.filter(
    (meeting) => meeting.state === DraftState.Draft
  ).length;

  return (
    <Card className="gap-0 py-0 shadow-xl">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="truncate text-sm font-semibold">{GLIMPSE_EVENT}</span>
        <span className="text-muted-foreground hidden text-xs sm:inline">
          SGT (GMT+8)
        </span>
      </div>
      <Tabs className="border-b px-2 pb-1" defaultValue={ACTIVE_TAB}>
        <TabsList variant="line">
          {TABS.map((tab) => (
            <TabsTrigger className="text-xs" key={tab} value={tab}>
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <span className="text-sm font-medium">
          {drafts} drafts ready to send
        </span>
        <Button size="sm">Send {drafts}</Button>
      </div>
      <ul className="border-t">
        {GLIMPSE_MEETINGS.map((meeting) => (
          <li
            className="flex items-center gap-3 border-b px-4 py-2.5 last:border-b-0"
            key={meeting.guest}
          >
            <Checkbox
              checked={meeting.state === DraftState.Draft}
              disabled={meeting.state !== DraftState.Draft}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center gap-2 truncate text-sm font-medium">
                {meeting.guest}
                <SketchTeamDots teams={meeting.teams} />
              </span>
              <span className="text-muted-foreground flex items-center gap-2 text-xs tabular-nums">
                {meeting.when}
                <Badge variant={BADGE[meeting.state]}>{meeting.state}</Badge>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
};
