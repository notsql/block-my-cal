import { FieldGroup } from "@bmc/ui/components/field";

import { AlwaysAskedField } from "./always-asked-field";
import { BlockQuestions } from "./block-questions";
import type { FormBlock } from "./form-blocks";
import { LandingLine } from "./landing-line";
import type { Builder } from "./use-form-builder";

// The guest's details: what is always asked, then the questions before any section.
export const DetailsBlock = ({
  block,
  builder,
}: {
  block: FormBlock;
  builder: Builder;
}) => {
  const { drag } = builder;

  return (
    <section aria-label={block.heading}>
      <div
        className="relative flex flex-col gap-4 px-5 py-4 sm:px-8 md:px-6"
        {...drag.placeProps(null)}
      >
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">{block.heading}</h3>
          <p className="text-muted-foreground text-sm">
            We email you a link to your booking, so you can change it later.
          </p>
        </div>
        <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
          <AlwaysAskedField label="Name" placeholder="Short answer" />
          <AlwaysAskedField label="Email" placeholder="Email" />
        </FieldGroup>
        {drag.landsAfter(null) ? <LandingLine /> : null}
      </div>
      <BlockQuestions block={block} builder={builder} />
    </section>
  );
};
