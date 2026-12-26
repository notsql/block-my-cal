import type { FormItemView } from "@bmc/models/form-item";

import { BlockHeader } from "./block-header";
import { BlockQuestions } from "./block-questions";
import type { FormBlock } from "./form-blocks";
import { FormCard } from "./form-card";
import { LandingLine } from "./landing-line";
import type { Builder } from "./use-form-builder";

// One section, with the questions in it.
export const FormBlockCard = ({
  block,
  builder,
  section,
}: {
  block: FormBlock;
  builder: Builder;
  section: FormItemView;
}) => (
  <section aria-label={block.heading} className="relative">
    <FormCard>
      <BlockHeader block={block} builder={builder} section={section} />
      <BlockQuestions block={block} builder={builder} />
    </FormCard>
    {builder.drag.landsAfterBlock(block) ? (
      <LandingLine className="-bottom-3" />
    ) : null}
  </section>
);
