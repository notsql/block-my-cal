import { Button } from "@bmc/ui/components/button";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@bmc/ui/components/pagination";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { ScheduleNote } from "./schedule-note";
import { PAGE_SIZE } from "./schedule-rows";

export const SchedulePagination = ({
  onPageChange,
  page,
  pages,
  timeZone,
  total,
}: {
  onPageChange: (page: number) => void;
  page: number;
  pages: number;
  timeZone: string;
  total: number;
}) => {
  const first = (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(page * PAGE_SIZE, total);

  const previous = () => {
    onPageChange(page - 1);
  };
  const next = () => {
    onPageChange(page + 1);
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <ScheduleNote
        count={
          <span className="tabular-nums">
            Showing {first}–{last} of {total}
          </span>
        }
        timeZone={timeZone}
      />
      <Pagination className="mx-0 w-auto shrink-0">
        <PaginationContent>
          <PaginationItem>
            <Button
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={previous}
              size="icon"
              variant="outline"
            >
              <ChevronLeftIcon aria-hidden="true" />
            </Button>
          </PaginationItem>
          <PaginationItem>
            <span className="px-2 text-sm tabular-nums">
              Page {page} of {pages}
            </span>
          </PaginationItem>
          <PaginationItem>
            <Button
              aria-label="Next page"
              disabled={page >= pages}
              onClick={next}
              size="icon"
              variant="outline"
            >
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
};
