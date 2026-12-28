import { FieldGroup } from "@bmc/ui/components/field";
import type { ReactNode } from "react";
import { useId } from "react";

// A titled part of a page of settings, or of the form that creates an event.
export const SettingsSection = ({
  children,
  heading: Heading = "h3",
  title,
}: {
  children: ReactNode;
  // The level below the page's own title.
  heading?: "h2" | "h3";
  title: string;
}) => {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-6 px-5 py-6 sm:px-8 md:py-8"
    >
      <Heading className="text-lg font-semibold" id={id}>
        {title}
      </Heading>
      <FieldGroup className="gap-6">{children}</FieldGroup>
    </section>
  );
};
