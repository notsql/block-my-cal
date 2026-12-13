import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { GuestStatus } from "@bmc/models/guest";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../event-detail";
import type { Member, Team } from "../people-types";
import { sendableIds } from "./filter-meetings";
import type { Guest } from "./guest-types";
import { InviteGuestDialog } from "./invite-guest-dialog";
import { MeetingCalendar } from "./meeting-calendar";
import type { Meeting } from "./meeting-types";
import type { Room } from "./room-types";
import { ScheduleAllButton } from "./schedule-all-button";
import { ScheduleGuests } from "./schedule-guests";
import type { RowSort, SortColumn } from "./schedule-rows";
import {
  filterCounts,
  filterRows,
  pageCount,
  RowFilter,
  rowMeetings,
  SortDirection,
  scheduleRows,
  sortRows,
} from "./schedule-rows";
import { ScheduleTools } from "./schedule-tools";
import { ScheduleView } from "./schedule-view";
import { SendBar } from "./send-bar";
import { useWideSchedule } from "./use-wide-schedule";

const EMPTY_CLASS =
  "text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm";

// Each guest and their meeting as one row: the whole round in a table or on a calendar.
export const ScheduleSection = ({
  event,
  guests,
  meetings,
  members,
  onViewChange,
  rooms,
  teams,
  view,
}: {
  event: EventDetail;
  guests: Guest[];
  meetings: Meeting[];
  members: Member[];
  onViewChange: (view: ScheduleView) => void;
  rooms: Room[];
  teams: Team[];
  view: ScheduleView;
}) => {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RowFilter>(RowFilter.All);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<RowSort | null>(null);
  const [page, setPage] = useState(1);

  const wide = useWideSchedule();
  const canManage = event.role === MemberRole.Organiser;
  const options = useQuery({
    ...orpc.meetingEdit.options.queryOptions({ input: { eventId: event.id } }),
    enabled: canManage,
  });
  const optionsByMeeting = new Map(
    (options.data ?? []).map((found) => [found.meetingId, found])
  );
  const rows = scheduleRows(guests, meetings, canManage);
  const waiting = guests.filter(
    ({ status }) =>
      status === GuestStatus.Submitted || status === GuestStatus.Unassigned
  ).length;
  const shown = sortRows(filterRows(rows, query, filter), sort);
  const pages = pageCount(shown);
  // A page past the end, after rows went away, shows the last one instead.
  const shownPage = Math.min(page, pages);
  const sendable = sendableIds(meetings);
  // A guest gone since they were ticked drops out of the selection.
  const selectedGuests = guests.filter(({ id }) => selected.has(id));
  // Ticks live in the table, so only there do the selection actions take over the toolbar.
  const isSelecting =
    canManage && view === ScheduleView.Table && selectedGuests.length > 0;
  // The bar offers only what applies to every ticked guest: sending, once each of them has
  // a draft ready.
  const allReady = selectedGuests.every(
    ({ meetingId }) => meetingId !== null && sendable.includes(meetingId)
  );
  const sendIds = allReady
    ? sendable.filter((id) =>
        selectedGuests.some(({ meetingId }) => meetingId === id)
      )
    : [];

  const changeSelected = (guestId: string, isSelected: boolean) => {
    setSelected((current) => {
      const next = new Set(current);

      if (isSelected) {
        next.add(guestId);
      } else {
        next.delete(guestId);
      }

      return next;
    });
  };
  const selectPage = (guestIds: string[], isSelected: boolean) => {
    setSelected((current) => {
      const next = new Set(current);

      for (const id of guestIds) {
        if (isSelected) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }

      return next;
    });
  };
  const clear = () => {
    setSelected(new Set());
  };
  // Narrowing or reordering the rows starts again from the first page.
  const search = (next: string) => {
    setQuery(next);
    setPage(1);
  };
  // The phone's sort menu sets the whole sort, either way round.
  const changeSort = (next: RowSort | null) => {
    setSort(next);
    setPage(1);
  };
  const changeFilter = (next: RowFilter) => {
    setFilter(next);
    setPage(1);
  };
  const sortBy = (column: SortColumn) => {
    const reverse =
      sort?.column === column && sort.direction === SortDirection.Ascending;

    setSort({
      column,
      direction: reverse ? SortDirection.Descending : SortDirection.Ascending,
    });
    setPage(1);
  };

  return (
    <section aria-labelledby="schedule-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-1">
          {/* A phone's tab already names the page, so the heading is left to screen readers. */}
          <h2
            className="text-lg font-semibold max-sm:sr-only"
            id="schedule-heading"
          >
            Schedule
          </h2>
          <p className="text-muted-foreground text-sm">
            {canManage
              ? "Guests and hosts hear about a meeting only once it is sent."
              : "The guests on your meetings."}{" "}
            Times are in {event.timeZone}.
          </p>
        </div>
        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <InviteGuestDialog eventId={event.id} />
            <ScheduleAllButton eventId={event.id} waiting={waiting} />
          </div>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <p className={EMPTY_CLASS}>No guests yet.</p>
      ) : (
        <>
          {isSelecting ? (
            <SendBar
              eventId={event.id}
              onClear={clear}
              selectedGuests={selectedGuests}
              sendIds={sendIds}
            />
          ) : (
            <ScheduleTools
              counts={filterCounts(rows)}
              filter={filter}
              onFilterChange={changeFilter}
              onQueryChange={search}
              onSortChange={changeSort}
              onViewChange={onViewChange}
              query={query}
              sort={sort}
              view={view}
              wide={wide}
            />
          )}
          {shown.length === 0 ? (
            <p className={EMPTY_CLASS}>No guests match.</p>
          ) : null}
          {shown.length > 0 && view === ScheduleView.Calendar ? (
            <MeetingCalendar
              event={event}
              meetings={rowMeetings(shown)}
              teams={teams}
            />
          ) : null}
          {shown.length > 0 && view === ScheduleView.Table ? (
            <ScheduleGuests
              canManage={canManage}
              event={event}
              members={members}
              onPageChange={setPage}
              onSelectedChange={changeSelected}
              onSelectPage={selectPage}
              onSort={sortBy}
              options={optionsByMeeting}
              page={shownPage}
              rooms={rooms}
              selected={selected}
              shown={shown}
              showRoom={event.format !== EventFormat.Online}
              sort={sort}
              teams={teams}
              wide={wide}
            />
          ) : null}
        </>
      )}
    </section>
  );
};
