import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../event-detail";
import type { Member, Team } from "../people-types";
import { sendableIds } from "./filter-meetings";
import type { Guest } from "./guest-types";
import { MeetingCalendar } from "./meeting-calendar";
import type { Meeting } from "./meeting-types";
import { PhoneActions } from "./phone-actions";
import type { Room } from "./room-types";
import { ScheduleActions } from "./schedule-actions";
import { ScheduleFilters } from "./schedule-filters";
import { ScheduleGuests } from "./schedule-guests";
import { ScheduleNote } from "./schedule-note";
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
import { ScheduleToolbar } from "./schedule-toolbar";
import { ScheduleTools } from "./schedule-tools";
import { ScheduleView } from "./schedule-view";
import { useGuestSelection } from "./use-guest-selection";
import { usePageSize } from "./use-page-size";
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
  const [sort, setSort] = useState<RowSort | null>(null);
  const [page, setPage] = useState(1);

  const wide = useWideSchedule();
  const pageSize = usePageSize(wide);
  const canManage = event.role === MemberRole.Organiser;
  const options = useQuery({
    ...orpc.meetingEdit.options.queryOptions({ input: { eventId: event.id } }),
    enabled: canManage,
  });
  const optionsByMeeting = new Map(
    (options.data ?? []).map((found) => [found.meetingId, found])
  );
  const rows = scheduleRows(guests, meetings, canManage);
  // Only the phone's list has select mode.
  const selection = useGuestSelection(
    canManage && !wide && view === ScheduleView.Table && rows.length > 0
  );
  const shown = sortRows(filterRows(rows, query, filter), sort);
  const pages = pageCount(shown, pageSize.size);
  // A page past the end, after rows went away, shows the last one instead.
  const shownPage = Math.min(page, pages);
  // Guests are selected in the table or list, so the calendar sets them aside. A
  // guest gone since they were selected drops out of the selection.
  const selectedGuests =
    view === ScheduleView.Table
      ? guests.filter(({ id }) => selection.selected.has(id))
      : [];

  const selectOne = (guestId: string) => {
    selection.start([guestId]);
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
  const changeSize = (next: number) => {
    pageSize.change(next);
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
      {/* The tab already names the page, so the heading is left to screen readers. */}
      <h2 className="sr-only" id="schedule-heading">
        Schedule
      </h2>
      {wide && (canManage || rows.length > 0) ? (
        <ScheduleToolbar>
          {rows.length > 0 ? (
            <ScheduleFilters
              counts={filterCounts(rows)}
              filter={filter}
              onFilterChange={changeFilter}
              onQueryChange={search}
              onViewChange={onViewChange}
              query={query}
              view={view}
            />
          ) : null}
          {canManage ? (
            <ScheduleActions
              eventId={event.id}
              onClear={selection.end}
              selectedGuests={selectedGuests}
              sendable={sendableIds(meetings)}
            />
          ) : null}
        </ScheduleToolbar>
      ) : null}
      {wide ? null : (
        <ScheduleTools
          counts={filterCounts(rows)}
          filter={filter}
          hasGuests={rows.length > 0}
          onFilterChange={changeFilter}
          onQueryChange={search}
          onSortChange={changeSort}
          onViewChange={onViewChange}
          query={query}
          selectedCount={selectedGuests.length}
          selection={selection}
          sort={sort}
          view={view}
        />
      )}
      {rows.length === 0 ? (
        <p className={EMPTY_CLASS}>No guests yet.</p>
      ) : (
        <>
          {shown.length === 0 ? (
            <p className={EMPTY_CLASS}>No guests match.</p>
          ) : null}
          {shown.length > 0 && view === ScheduleView.Calendar ? (
            <>
              <MeetingCalendar
                event={event}
                meetings={rowMeetings(shown)}
                teams={teams}
              />
              <ScheduleNote timeZone={event.timeZone} />
            </>
          ) : null}
          {shown.length > 0 && view === ScheduleView.Table ? (
            <ScheduleGuests
              canManage={canManage}
              event={event}
              members={members}
              onPageChange={setPage}
              onPageSizeChange={changeSize}
              onSelect={selectOne}
              onSelectedChange={selection.change}
              onSelectPage={selection.changeMany}
              onSort={sortBy}
              options={optionsByMeeting}
              page={shownPage}
              pageSize={pageSize.size}
              rooms={rooms}
              selected={selection.selected}
              selecting={selection.selecting}
              shown={shown}
              showRoom={event.format !== EventFormat.Online}
              sort={sort}
              teams={teams}
              wide={wide}
            />
          ) : null}
        </>
      )}
      <PhoneActions
        canManage={canManage}
        eventId={event.id}
        selectedGuests={selectedGuests}
        selection={selection}
        sendable={sendableIds(meetings)}
      />
    </section>
  );
};
