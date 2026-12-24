import type { Owner } from "@bmc/models/availability-block";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import {
  cellMinutes,
  hasNextPage,
  pageDays,
  rowStarts,
} from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";
import { sameRanges } from "@/components/timetable/ranges";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";
import { WeekNav } from "@/components/timetable/week-nav";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import type { EventDetail } from "../../-components/event-detail";
import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { HoursSwitch } from "./hours-switch";
import { SaveBar } from "./save-bar";

// A phone gets the full week too, and scrolls sideways through it.
const DAYS_PER_PAGE = 7;
const COULD_NOT_SAVE =
  "We couldn't save this availability. Check your connection and try again.";
const UNSAVED = "The time marked since you last saved will be lost.";

// The blocker's handlers only exist while a navigation is held.
const doNothing = () => undefined;

export const AvailabilityEditor = ({
  event,
  label,
  owner,
}: {
  event: EventDetail;
  label: string;
  owner: Owner;
}) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Range[] | null>(null);
  const [page, setPage] = useState(0);
  const [allHours, setAllHours] = useState(false);
  const wide = useWideTimetable();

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

  const hoursSwitch = (
    <HoursSwitch checked={allHours} onCheckedChange={setAllHours} />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        {/* A phone swipes between weeks, so the arrows only appear there when focused, and
            the switch moves to the bar at the bottom. */}
        <div className="flex flex-wrap items-center justify-between gap-3 max-sm:contents">
          <div className="max-sm:not-focus-within:sr-only">
            <WeekNav
              days={days}
              hasNext={hasNext}
              hasPrevious={hasPrevious}
              onNext={showNext}
              onPrevious={showPrevious}
            />
          </div>
          {wide ? hoursSwitch : null}
        </div>

        <AvailabilityGrid
          blocks={draft ?? savedBlocks}
          cell={cell}
          days={days}
          label={label}
          nextDays={hasNext ? daysOn(page + 1) : undefined}
          onChange={setDraft}
          onNextDays={hasNext ? showNext : undefined}
          onPreviousDays={hasPrevious ? showPrevious : undefined}
          previousDays={hasPrevious ? daysOn(page - 1) : undefined}
          rows={rowStarts(cell, allHours)}
          scrolls
          timeZone={event.timeZone}
        />
      </div>

      {save.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            {errorMessage(save.error, COULD_NOT_SAVE)}
          </AlertDescription>
        </Alert>
      ) : null}

      <SaveBar
        hasChanges={hasChanges}
        leading={wide ? null : hoursSwitch}
        note={wide ? undefined : `Times are in ${event.timeZone}.`}
        onDiscard={discard}
        onSave={submit}
        saving={save.isPending}
      />
      <UnsavedChangesDialog
        description={UNSAVED}
        onLeave={blocker.proceed ?? doNothing}
        onStay={blocker.reset ?? doNothing}
        open={blocker.status === "blocked"}
      />
    </div>
  );
};
