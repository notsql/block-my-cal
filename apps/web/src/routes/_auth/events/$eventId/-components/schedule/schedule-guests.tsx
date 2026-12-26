import type { ComponentProps } from "react";

import { ScheduleList } from "./schedule-list";
import { SchedulePagination } from "./schedule-pagination";
import type { ScheduleRow } from "./schedule-rows";
import { pageCount, pageOf } from "./schedule-rows";
import { ScheduleTable } from "./schedule-table";
import { ShowMore } from "./show-more";

// The guests as a paged table from lg up, where sorting and select-all live in its
// headings. Narrower, as a list that grows a page at a time as it is scrolled: the
// toolbar sorts it, each row's menu acts on it, and select mode picks several.
export const ScheduleGuests = ({
  onPageChange,
  onPageSizeChange,
  onSelect,
  page,
  pageSize,
  selecting,
  shown,
  wide,
  ...props
}: Omit<ComponentProps<typeof ScheduleTable>, "rows"> & {
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  // Starts selecting on a phone, with this guest.
  onSelect: (guestId: string) => void;
  page: number;
  pageSize: number;
  selecting: boolean;
  shown: ScheduleRow[];
  wide: boolean;
}) => {
  if (wide) {
    return (
      <>
        <ScheduleTable {...props} rows={pageOf(shown, page, pageSize)} />
        <SchedulePagination
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          page={page}
          pageSize={pageSize}
          pages={pageCount(shown, pageSize)}
          timeZone={props.event.timeZone}
          total={shown.length}
        />
      </>
    );
  }

  const rows = shown.slice(0, page * pageSize);

  const more = () => {
    onPageChange(page + 1);
  };

  return (
    <>
      <ScheduleList
        {...props}
        onSelect={onSelect}
        rows={rows}
        selecting={selecting}
      />
      <ShowMore
        onMore={more}
        shown={rows.length}
        timeZone={props.event.timeZone}
        total={shown.length}
      />
    </>
  );
};
