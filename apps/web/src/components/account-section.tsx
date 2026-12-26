import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";
import { useId } from "react";

export const AccountSection = ({
  children,
  title,
  wide = false,
}: {
  children: ReactNode;
  title: string;
  wide?: boolean;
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
      <div className={cn("md:col-span-2", !wide && "md:max-w-sm")}>
        {children}
      </div>
    </section>
  );
};
