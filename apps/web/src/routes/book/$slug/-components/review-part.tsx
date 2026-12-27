import { Button } from "@bmc/ui/components/button";
import type { ReactNode } from "react";
import { useId } from "react";

// One step's worth of what was given, with the way back to it.
export const ReviewPart = ({
  children,
  editName,
  onEdit,
  title,
}: {
  children: ReactNode;
  // What the button edits, for those who hear it on its own.
  editName: string;
  onEdit: () => void;
  title: string;
}) => {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-2 border-t pt-4 first:border-t-0 first:pt-0"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="min-w-0 font-semibold wrap-break-word" id={id}>
          {title}
        </h3>
        <Button
          aria-label={`Edit ${editName}`}
          onClick={onEdit}
          size="sm"
          type="button"
          variant="outline"
        >
          Edit
        </Button>
      </div>
      {children}
    </section>
  );
};
