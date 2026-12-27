import type { FormItemView } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";

import type { EventDetail } from "../../-components/event-detail";
import { ADD_SECTION_ID } from "./element-ids";
import { FirstStepCard } from "./first-step-card";
import { FormBlockCard } from "./form-block-card";
import { FormCard } from "./form-card";
import { ImportMenu } from "./import-menu";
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
  const builder = useFormBuilder(event, items);

  const addSection = () => {
    builder.open(ADD_SECTION_ID);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* The tab already names the page for those who can see it. */}
      <h2 className="sr-only">Form</h2>

      <div className="flex flex-col gap-6" {...builder.drag.formProps}>
        {builder.blocks.map((block) =>
          block.section === null ? (
            <FirstStepCard
              block={block}
              builder={builder}
              event={event}
              key={block.id}
            />
          ) : (
            <FormBlockCard
              block={block}
              builder={builder}
              key={block.id}
              section={block.section}
            />
          )
        )}
      </div>

      {builder.openEditor === ADD_SECTION_ID ? (
        <FormCard>
          <div className="px-5 py-4 sm:px-8 md:px-6">
            <ItemForm builder={builder} isSection openerId={ADD_SECTION_ID} />
          </div>
        </FormCard>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              className="h-12 w-full rounded-xl"
              id={ADD_SECTION_ID}
              onClick={addSection}
              type="button"
              variant="outline"
            >
              <PlusIcon aria-hidden="true" />
              Add section
            </Button>
            <ImportMenu eventId={event.id} />
          </div>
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
