import type { Owner } from "@bmc/models/availability-block";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { cn } from "@bmc/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import { CalendarPanel } from "@/components/timetable/calendar-panel";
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
import { useFormat } from "@/components/use-format";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import type { EventDetail } from "../../-components/event-detail";
import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { AvailabilityLoading } from "./availability-loading";
import { hoursNote } from "./hours-note";
import { HoursSwitch } from "./hours-switch";
import { SaveBar } from "./save-bar";

const COULD_NOT_SAVE =
  "We couldn't save this availability. Check your connection and try again.";
const UNSAVED = "The time marked since you last saved will be lost.";

// The blocker's handlers only exist while a navigation is held.
const doNothing = () => undefined;

export const AvailabilityEditor = ({
  event,
  heading,
  isFlat,
  label,
  owner,
  underHeading = false,
}: {
  event: EventDetail;
  // The page's title, at the top of the panel.
  heading?: ReactNode;
  // Part of a sheet, rather than a card of its own.
  isFlat?: boolean;
  label: string;
  owner: Owner;
  // The page has a heading of its own above, which a phone's toolbar is ruled off from.
  underHeading?: boolean;
}) => {
  const format = useFormat();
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
    <div className="flex flex-1 flex-col">
      <CalendarPanel
        className={cn(isFlat && "rounded-br-xl")}
        footer={
          <>
            {save.isError ? (
              <Alert
                className="max-sm:my-4 sm:mx-6 sm:mb-4 sm:w-auto"
                variant="destructive"
              >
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
              note={hoursNote(event, format)}
              onDiscard={discard}
              onSave={submit}
              saving={save.isPending}
            />
          </>
        }
        heading={heading}
        isFlat={isFlat}
        toolbar={
          <CalendarToolbar
            className={cn(underHeading && "max-sm:border-t")}
            days={days}
            hasNext={hasNext}
            hasPrevious={hasPrevious}
            onNext={showNext}
            onPrevious={showPrevious}
          />
        }
      >
        {/* A failed load counts as fetched, so the timetable still shows. */}
        {saved.isFetched ? (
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
            rows={rowStarts(cell, allHours, event)}
            timeZone={event.timeZone}
          />
        ) : (
          <AvailabilityLoading days={days} />
        )}
      </CalendarPanel>
      <UnsavedChangesDialog
        description={UNSAVED}
        onLeave={blocker.proceed ?? doNothing}
        onStay={blocker.reset ?? doNothing}
        open={blocker.status === "blocked"}
      />
    </div>
  );
};
