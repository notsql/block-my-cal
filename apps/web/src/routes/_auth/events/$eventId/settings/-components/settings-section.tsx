import { FieldGroup } from "@bmc/ui/components/field";
import type { ReactNode } from "react";
import { useId } from "react";

// A titled part of a settings page. The title sits above, as the settings menu takes the side.
export const SettingsSection = ({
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
      className="flex flex-col gap-6 px-5 py-6 sm:px-8 md:px-0 md:py-8"
    >
      <h3 className="text-lg font-semibold" id={id}>
        {title}
      </h3>
      <FieldGroup className="gap-6">{children}</FieldGroup>
    </section>
  );
};
