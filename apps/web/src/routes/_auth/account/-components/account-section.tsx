import type { ReactNode } from "react";
import { useId } from "react";

export const AccountSection = ({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) => {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="grid gap-4 px-5 py-6 sm:px-8 md:grid-cols-3 md:px-0 md:py-8"
    >
      <h2 className="font-semibold" id={id}>
        {title}
      </h2>
      <div className="md:col-span-2 md:max-w-sm">{children}</div>
    </section>
  );
};
