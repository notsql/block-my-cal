import { Button } from "@bmc/ui/components/button";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@bmc/ui/components/pagination";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { PAGE_SIZE } from "./schedule-rows";

export const SchedulePagination = ({
  onPageChange,
  page,
  pages,
  total,
}: {
  onPageChange: (page: number) => void;
  page: number;
  pages: number;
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
      <p className="text-muted-foreground text-sm tabular-nums">
        Showing {first}–{last} of {total}
      </p>
      <Pagination className="mx-0 w-auto">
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
