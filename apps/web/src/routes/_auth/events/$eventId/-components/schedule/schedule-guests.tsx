import type { ComponentProps } from "react";

import { ScheduleList } from "./schedule-list";
import { SchedulePagination } from "./schedule-pagination";
import type { ScheduleRow } from "./schedule-rows";
import { PAGE_SIZE, pageCount, pageOf } from "./schedule-rows";
import { ScheduleTable } from "./schedule-table";
import { ShowMore } from "./show-more";

// The guests as a paged table from lg up, where sorting and select-all live in its
// headings. Narrower, as a list that grows a page at a time as it is scrolled, with no
// ticking: the toolbar sorts it and each row's menu acts on it.
export const ScheduleGuests = ({
  onPageChange,
  page,
  shown,
  wide,
  ...props
}: Omit<ComponentProps<typeof ScheduleTable>, "rows"> & {
  onPageChange: (page: number) => void;
  page: number;
  shown: ScheduleRow[];
  wide: boolean;
}) => {
  if (wide) {
    return (
      <>
        <ScheduleTable {...props} rows={pageOf(shown, page)} />
        <SchedulePagination
          onPageChange={onPageChange}
          page={page}
          pages={pageCount(shown)}
          timeZone={props.event.timeZone}
          total={shown.length}
        />
      </>
    );
  }

  const rows = shown.slice(0, page * PAGE_SIZE);

  const more = () => {
    onPageChange(page + 1);
  };

  return (
    <>
      <ScheduleList {...props} rows={rows} />
      <ShowMore
        onMore={more}
        shown={rows.length}
        timeZone={props.event.timeZone}
        total={shown.length}
      />
    </>
  );
};
