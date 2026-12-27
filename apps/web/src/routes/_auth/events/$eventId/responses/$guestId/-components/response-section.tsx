import type { ReactNode } from "react";
import { useId } from "react";

// One part of a guest's response. Its rule reaches a phone's edges, as in the lists.
export const ResponseSection = ({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) => {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="mt-2 flex flex-col gap-4 border-t pt-6 max-md:-mx-5 max-md:px-5 sm:max-md:-mx-8 sm:max-md:px-8"
    >
      <h3 className="text-lg font-semibold" id={titleId}>
        {title}
      </h3>
      {children}
    </section>
  );
};
