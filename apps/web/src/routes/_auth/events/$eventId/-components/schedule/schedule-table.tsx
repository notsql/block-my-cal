import { Checkbox } from "@bmc/ui/components/checkbox";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@bmc/ui/components/table";

import type { EventDetail } from "../event-detail";
import type { Member, Team } from "../people-types";
import type { MeetingOptions } from "./meeting-types";
import type { Room } from "./room-types";
import { ScheduleRow } from "./schedule-row";
import type { ScheduleRow as Row, RowSort } from "./schedule-rows";
import { SortColumn } from "./schedule-rows";
import { SortHeader } from "./sort-header";
import { useAsksQuestions } from "./use-asks-questions";

export const ScheduleTable = ({
  canManage,
  event,
  members,
  onSelectedChange,
  onSelectPage,
  onSort,
  options,
  rooms,
  rows,
  selected,
  showRoom,
  sort,
  teams,
}: {
  canManage: boolean;
  event: EventDetail;
  members: Member[];
  onSelectedChange: (guestId: string, selected: boolean) => void;
  onSelectPage: (guestIds: string[], selected: boolean) => void;
  onSort: (column: SortColumn) => void;
  options: Map<string, MeetingOptions>;
  rooms: Room[];
  rows: Row[];
  selected: Set<string>;
  sort: RowSort;
  showRoom: boolean;
  teams: Team[];
}) => {
  // Hosts who can't manage have a menu only for the guests' answers.
  const asksQuestions = useAsksQuestions(event.id);
  const hasMenus = canManage || asksQuestions;
  const pageIds = rows.map(({ guest }) => guest.id);
  const pickedOnPage = pageIds.filter((id) => selected.has(id)).length;

  const selectPage = (checked: boolean) => {
    onSelectPage(pageIds, checked);
  };

  return (
    <div className="-mb-px overflow-hidden border-y">
      <Table>
        <TableHeader className="bg-muted">
          <TableRow className="*:first:pl-6 *:last:pr-6">
            {canManage ? (
              <TableHead className="w-8">
                <Checkbox
                  aria-label="Select all on this page"
                  checked={pickedOnPage === pageIds.length}
                  className="mt-0.5"
                  onCheckedChange={selectPage}
                />
              </TableHead>
            ) : null}
            <SortHeader
              column={SortColumn.Guest}
              label="Guest"
              onSort={onSort}
              sort={sort}
            />
            <SortHeader
              column={SortColumn.Created}
              label="Created"
              onSort={onSort}
              sort={sort}
            />
            <SortHeader
              column={SortColumn.When}
              label="When"
              onSort={onSort}
              sort={sort}
            />
            <TableHead>Panel</TableHead>
            {showRoom ? <TableHead>Room</TableHead> : null}
            <SortHeader
              column={SortColumn.Status}
              label="Status"
              onSort={onSort}
              sort={sort}
            />
            {hasMenus ? (
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <ScheduleRow
              canManage={canManage}
              event={event}
              hasMenus={hasMenus}
              key={row.guest.id}
              members={members}
              onSelectedChange={onSelectedChange}
              options={
                row.meeting === null ? undefined : options.get(row.meeting.id)
              }
              rooms={rooms}
              row={row}
              selected={selected.has(row.guest.id)}
              showRoom={showRoom}
              teams={teams}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
