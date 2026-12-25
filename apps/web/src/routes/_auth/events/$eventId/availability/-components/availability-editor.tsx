import type { Owner } from "@bmc/models/availability-block";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { Card } from "@bmc/ui/components/card";
import { cn } from "@bmc/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import { CalendarToolbar } from "@/components/timetable/calendar-toolbar";
import {
  cellMinutes,
  DAYS_PER_PAGE,
  hasNextPage,
  pageDays,
  rowStarts,
} from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";
import { sameRanges } from "@/components/timetable/ranges";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import type { EventDetail } from "../../-components/event-detail";
import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { HoursSwitch } from "./hours-switch";
import { SaveBar } from "./save-bar";

const COULD_NOT_SAVE =
  "We couldn't save this availability. Check your connection and try again.";
const UNSAVED = "The time marked since you last saved will be lost.";

// The blocker's handlers only exist while a navigation is held.
const doNothing = () => undefined;

export const AvailabilityEditor = ({
  event,
  label,
  owner,
  underHeading = false,
}: {
  event: EventDetail;
  label: string;
  owner: Owner;
  // The page has a heading of its own above, which leaves the panel less room.
  underHeading?: boolean;
}) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Range[] | null>(null);
  const [page, setPage] = useState(0);
  const [allHours, setAllHours] = useState(false);

  const saved = useQuery(
    orpc.availabilityBlock.list.queryOptions({
      input: { eventId: event.id, owner },
    })
  );
  const save = useMutation(
    orpc.availabilityBlock.set.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.availabilityBlock.list.key(),
        });
        setDraft(null);
        toast.success("Availability saved");
      },
    })
  );

  const savedBlocks = saved.data ?? [];
  const hasChanges = draft !== null && !sameRanges(draft, savedBlocks);
  const blocker = useBlocker({
    shouldBlockFn: () => hasChanges,
    enableBeforeUnload: hasChanges,
    withResolver: true,
  });

  const cell = cellMinutes(event.slotMinutes);
  const daysOn = (at: number): string[] =>
    pageDays(event.startsOn, event.endsOn, at, DAYS_PER_PAGE);
  const days = daysOn(page);
  const hasNext = hasNextPage(
    event.startsOn,
    event.endsOn,
    page,
    DAYS_PER_PAGE
  );
  const hasPrevious = page > 0;

  const showNext = () => {
    setPage(page + 1);
  };
  const showPrevious = () => {
    setPage(page - 1);
  };
  const discard = () => {
    setDraft(null);
  };
  const submit = () => {
    if (draft === null) {
      return;
    }

    save.mutate({ eventId: event.id, owner, blocks: draft });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* The calendar's panel: its toolbar and save bar stay put while the hours scroll
          between them. A phone has no panel; the page itself scrolls, toolbar and all. */}
      <Card
        className={cn(
          "gap-0 py-0 max-sm:contents sm:min-h-96",
          underHeading ? "sm:max-h-panel-under-heading" : "sm:max-h-panel"
        )}
      >
        <div className="flex flex-col max-sm:-mx-5 sm:min-h-0">
          <CalendarToolbar
            className={cn(underHeading && "max-sm:border-t")}
            days={days}
            hasNext={hasNext}
            hasPrevious={hasPrevious}
            onNext={showNext}
            onPrevious={showPrevious}
          />

          <div className="max-sm:contents sm:min-h-0 sm:scroll-pt-10 sm:overflow-y-auto">
            <AvailabilityGrid
              blocks={draft ?? savedBlocks}
              cell={cell}
              days={days}
              headerTop="top-23.25 sm:top-0"
              label={label}
              nextDays={hasNext ? daysOn(page + 1) : undefined}
              onChange={setDraft}
              onNextDays={hasNext ? showNext : undefined}
              onPreviousDays={hasPrevious ? showPrevious : undefined}
              previousDays={hasPrevious ? daysOn(page - 1) : undefined}
              rows={rowStarts(cell, allHours)}
              timeZone={event.timeZone}
            />
          </div>
        </div>

        {save.isError ? (
          <Alert className="sm:mx-6 sm:mb-4 sm:w-auto" variant="destructive">
            <AlertDescription>
              {errorMessage(save.error, COULD_NOT_SAVE)}
            </AlertDescription>
          </Alert>
        ) : null}

        <SaveBar
          hasChanges={hasChanges}
          leading={
            <HoursSwitch checked={allHours} onCheckedChange={setAllHours} />
          }
          note={`Times are in ${event.timeZone}.`}
          onDiscard={discard}
          onSave={submit}
          saving={save.isPending}
        />
      </Card>
      <UnsavedChangesDialog
        description={UNSAVED}
        onLeave={blocker.proceed ?? doNothing}
        onStay={blocker.reset ?? doNothing}
        open={blocker.status === "blocked"}
      />
    </div>
  );
};
