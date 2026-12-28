import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@bmc/ui/components/pagination";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "lucide-react";

import { PageButton } from "./page-button";
import { PageSizeSelect } from "./page-size-select";
import { ScheduleNote } from "./schedule-note";

export const SchedulePagination = ({
  onPageChange,
  onPageSizeChange,
  page,
  pages,
  pageSize,
  timeZone,
  total,
}: {
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  page: number;
  pages: number;
  pageSize: number;
  timeZone: string;
  total: number;
}) => {
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const atStart = page <= 1;
  const atEnd = page >= pages;

  return (
    <div className="flex items-center justify-between gap-3 border-t px-6 py-4 lg:mt-auto">
      <ScheduleNote
        count={
          <span className="tabular-nums">
            Showing {first}–{last} of {total}
          </span>
        }
        timeZone={timeZone}
      />
      <div className="flex shrink-0 items-center gap-4">
        <PageSizeSelect onChange={onPageSizeChange} value={pageSize} />
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <span className="px-2 text-sm font-medium tabular-nums">
                Page {page} of {pages}
              </span>
            </PaginationItem>
            <PageButton
              disabled={atStart}
              icon={ChevronsLeftIcon}
              label="First page"
              onPageChange={onPageChange}
              to={1}
            />
            <PageButton
              disabled={atStart}
              icon={ChevronLeftIcon}
              label="Previous page"
              onPageChange={onPageChange}
              to={page - 1}
            />
            <PageButton
              disabled={atEnd}
              icon={ChevronRightIcon}
              label="Next page"
              onPageChange={onPageChange}
              to={page + 1}
            />
            <PageButton
              disabled={atEnd}
              icon={ChevronsRightIcon}
              label="Last page"
              onPageChange={onPageChange}
              to={pages}
            />
          </PaginationContent>
        </Pagination>
      </div>
    </div>
  );
};
