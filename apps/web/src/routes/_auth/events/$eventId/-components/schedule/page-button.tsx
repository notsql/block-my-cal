import { Button } from "@bmc/ui/components/button";
import { PaginationItem } from "@bmc/ui/components/pagination";
import type { LucideIcon } from "lucide-react";

// Jumps to one page of the table.
export const PageButton = ({
  disabled,
  icon: Icon,
  label,
  onPageChange,
  to,
}: {
  disabled: boolean;
  icon: LucideIcon;
  label: string;
  onPageChange: (page: number) => void;
  to: number;
}) => {
  const go = () => {
    onPageChange(to);
  };

  return (
    <PaginationItem>
      <Button
        aria-label={label}
        disabled={disabled}
        onClick={go}
        size="icon"
        variant="outline"
      >
        <Icon aria-hidden="true" />
      </Button>
    </PaginationItem>
  );
};
