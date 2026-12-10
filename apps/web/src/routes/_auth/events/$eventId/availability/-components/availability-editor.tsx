import type { Owner } from "@bmc/models/availability-block";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { AvailabilityGrid } from "./availability-grid";
import { cellMinutes, hasNextPage, pageDays, rowStarts } from "./grid-geometry";
import { HoursSwitch } from "./hours-switch";
import type { Range } from "./ranges";
import { sameRanges } from "./ranges";
import { SaveBar } from "./save-bar";
import { useDaysPerPage } from "./use-days-per-page";
import { WeekNav } from "./week-nav";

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
  const perPage = useDaysPerPage();

  const saved = useQuery(
    orpc.availabilityBlock.list.queryOptions({
      input: { eventId: event.id, owner },
    })
  );
  const save = useMutation(
    orpc.availabilityBlock.set.mutationOptions({
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: orpc.availabilityBlock.list.key(),
          }),
          queryClient.invalidateQueries({
            queryKey: orpc.event.dashboard.key(),
          }),
        ]);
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
  const days = pageDays(event.startsOn, event.endsOn, page, perPage);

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
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <WeekNav
            days={days}
            hasNext={hasNextPage(event.startsOn, event.endsOn, page, perPage)}
            hasPrevious={page > 0}
            onNext={showNext}
            onPrevious={showPrevious}
          />
          <HoursSwitch checked={allHours} onCheckedChange={setAllHours} />
        </div>

        <AvailabilityGrid
          blocks={draft ?? savedBlocks}
          cell={cell}
          days={days}
          label={label}
          onChange={setDraft}
          rows={rowStarts(cell, allHours)}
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
