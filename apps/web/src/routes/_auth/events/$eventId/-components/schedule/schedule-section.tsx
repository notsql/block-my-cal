import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../event-detail";
import type { Member, Team } from "../people-types";
import { CalendarNote } from "./calendar-note";
import { sendableIds } from "./filter-meetings";
import type { Guest } from "./guest-types";
import { MeetingCalendar } from "./meeting-calendar";
import type { Meeting } from "./meeting-types";
import { NoMatches } from "./no-matches";
import { NoResponses } from "./no-responses";
import { PhoneActions } from "./phone-actions";
import type { Room } from "./room-types";
import { ScheduleActions } from "./schedule-actions";
import { ScheduleFilters } from "./schedule-filters";
import { ScheduleGuests } from "./schedule-guests";
import type { RowSort, SortColumn } from "./schedule-rows";
import {
  DEFAULT_SORT,
  filterCounts,
  filterRows,
  firstDirection,
  pageCount,
  RowFilter,
  rowMeetings,
  SortDirection,
  scheduleRows,
  sortRows,
} from "./schedule-rows";
import { ScheduleSheet } from "./schedule-sheet";
import { ScheduleToolbar } from "./schedule-toolbar";
import { ScheduleTools } from "./schedule-tools";
import { ScheduleView } from "./schedule-view";
import { useGuestSelection } from "./use-guest-selection";
import { usePageSize } from "./use-page-size";
import { useWideSchedule } from "./use-wide-schedule";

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
  const [sort, setSort] = useState<RowSort>(DEFAULT_SORT);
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
  const matching = filterRows(rows, query, filter);
  const shown = sortRows(matching, sort);
  const isCalendar = view === ScheduleView.Calendar;
  const isUnmatched = rows.length > 0 && shown.length === 0;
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
  // The phone's sort menu calls this itself; the table's headings go through sortBy.
  const changeSort = (next: RowSort) => {
    setSort(next);
    setPage(1);
  };
  const changeFilter = (next: RowFilter) => {
    setFilter(next);
    setPage(1);
  };
  const clearFilters = () => {
    search("");
    changeFilter(RowFilter.All);
  };
  const changeSize = (next: number) => {
    pageSize.change(next);
    setPage(1);
  };
  const sortBy = (column: SortColumn) => {
    if (sort.column !== column) {
      changeSort({ column, direction: firstDirection(column) });
      return;
    }

    changeSort({
      column,
      direction:
        sort.direction === SortDirection.Ascending
          ? SortDirection.Descending
          : SortDirection.Ascending,
    });
  };

  return (
    <ScheduleSheet wide={wide}>
      {wide ? (
        <ScheduleToolbar>
          <ScheduleFilters
            counts={filterCounts(rows)}
            filter={filter}
            onFilterChange={changeFilter}
            onQueryChange={search}
            onViewChange={onViewChange}
            query={query}
            view={view}
          />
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
      {rows.length === 0 && !isCalendar ? <NoResponses event={event} /> : null}
      {isUnmatched ? <NoMatches onClear={clearFilters} /> : null}
      {isCalendar && !isUnmatched ? (
        <>
          <MeetingCalendar
            event={event}
            isFlat={wide}
            meetings={rowMeetings(matching)}
            teams={teams}
          />
          <CalendarNote hasPhoneBar={canManage} timeZone={event.timeZone} />
        </>
      ) : null}
      {shown.length > 0 && !isCalendar ? (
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
      <PhoneActions
        canManage={canManage}
        eventId={event.id}
        selectedGuests={selectedGuests}
        selection={selection}
        sendable={sendableIds(meetings)}
      />
    </ScheduleSheet>
  );
};
