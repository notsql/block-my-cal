import type { ReactNode } from "react";
import { useId } from "react";

// One part of a guest's response, under a rule across the card.
export const ResponseSection = ({
  children,
  note,
  title,
}: {
  children: ReactNode;
  // Small print that goes for the whole part.
  note?: ReactNode;
  title: string;
}) => {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-5 border-t px-5 py-6 sm:px-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-lg font-semibold" id={titleId}>
          {title}
        </h3>
        {note}
      </div>
      {children}
    </section>
  );
};
