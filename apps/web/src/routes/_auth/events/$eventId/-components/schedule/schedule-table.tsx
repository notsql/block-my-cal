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
import {
  interviewerColumns,
  interviewerHeading,
  SortColumn,
} from "./schedule-rows";
import { SortHeader } from "./sort-header";

export const ScheduleTable = ({
  canManage,
  event,
  members,
  onSelectedChange,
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
  onSelectedChange: (meetingId: string, selected: boolean) => void;
  onSort: (column: SortColumn) => void;
  options: Map<string, MeetingOptions>;
  rooms: Room[];
  rows: Row[];
  selected: Set<string>;
  sort: RowSort | null;
  showRoom: boolean;
  teams: Team[];
}) => {
  const interviewers = interviewerColumns(rows);
  const seats = Array.from({ length: interviewers }, (_, index) => index + 1);

  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            {canManage ? (
              <TableHead>
                <span className="sr-only">Select</span>
              </TableHead>
            ) : null}
            <SortHeader
              column={SortColumn.Guest}
              label="Guest"
              onSort={onSort}
              sort={sort}
            />
            <SortHeader
              column={SortColumn.When}
              label="When"
              onSort={onSort}
              sort={sort}
            />
            <TableHead>Teams</TableHead>
            {seats.map((seat) => (
              <TableHead key={seat}>
                {interviewerHeading(seat, interviewers)}
              </TableHead>
            ))}
            {showRoom ? <TableHead>Room</TableHead> : null}
            <SortHeader
              column={SortColumn.Status}
              label="Status"
              onSort={onSort}
              sort={sort}
            />
            {canManage ? (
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
              interviewers={interviewers}
              key={row.guest.id}
              members={members}
              onSelectedChange={onSelectedChange}
              options={
                row.meeting === null ? undefined : options.get(row.meeting.id)
              }
              rooms={rooms}
              row={row}
              selected={row.meeting !== null && selected.has(row.meeting.id)}
              showRoom={showRoom}
              teams={teams}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
