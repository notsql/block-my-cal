import type { FormItemView } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";

import type { EventDetail } from "../../-components/event-detail";
import { ADD_SECTION_ID } from "./element-ids";
import { FormBlockCard } from "./form-block-card";
import { FormCard } from "./form-card";
import { ItemForm } from "./item-form";
import { TimesCard } from "./times-card";
import { useFormBuilder } from "./use-form-builder";

// The event's form, a card for each block, edited in place.
export const FormBuilder = ({
  event,
  items,
}: {
  event: EventDetail;
  items: FormItemView[];
}) => {
  const builder = useFormBuilder(event.id, items);

  const addSection = () => {
    builder.open(ADD_SECTION_ID);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">Form</h2>
        <p className="text-muted-foreground text-sm">
          What guests fill in when they book. Click a question to edit it, and
          click away to save. Changes are live straight away.
        </p>
      </div>

      <div className="flex flex-col gap-6" {...builder.drag.formProps}>
        {builder.blocks.map((block) => (
          <FormBlockCard block={block} builder={builder} key={block.id} />
        ))}
      </div>

      {builder.openEditor === ADD_SECTION_ID ? (
        <FormCard>
          <div className="px-5 py-4 sm:px-8 md:px-6">
            <ItemForm builder={builder} isSection openerId={ADD_SECTION_ID} />
          </div>
        </FormCard>
      ) : (
        <div className="flex flex-col gap-2 py-6">
          <Button
            className="border-primary/40 bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary h-14 w-full border-dashed text-base"
            id={ADD_SECTION_ID}
            onClick={addSection}
            type="button"
            variant="outline"
          >
            <PlusIcon aria-hidden="true" />
            Add section
          </Button>
          <p className="text-muted-foreground text-center text-sm">
            Guests see each section as a new step.
          </p>
        </div>
      )}

      <TimesCard event={event} />

      {/* Always on the page, so screen readers announce the text when it arrives. */}
      <p className="sr-only" role="status">
        {builder.news}
      </p>
    </div>
  );
};
