import type { ReactNode } from "react";
import { useId } from "react";

import { LinkButton } from "./link-button";

// One step's worth of what was given, with the way to change it.
export const ReviewPart = ({
  children,
  title,
  editName = title,
  onEdit,
}: {
  children: ReactNode;
  // What the button edits, for those who hear it on its own.
  editName?: string;
  // Left out when it cannot be changed.
  onEdit?: () => void;
  title: string;
}) => {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 text-base font-semibold wrap-break-word" id={id}>
          {title}
        </h3>
        {onEdit === undefined ? null : (
          <LinkButton
            accessibleName={`Edit ${editName}`}
            label="Edit"
            onClick={onEdit}
          />
        )}
      </div>
      {children}
    </section>
  );
};
