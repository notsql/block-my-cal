import type { FormItemView } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { useBlocker } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";

import type { EventDetail } from "../../-components/event-detail";
import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { ADD_SECTION_ID, ITEM_FORM_ID } from "./element-ids";
import { FormBlockCard } from "./form-block-card";
import { FormCard } from "./form-card";
import { FormPreview } from "./form-preview";
import { ItemForm } from "./item-form";
import { useFormBuilder } from "./use-form-builder";

// The blocker's handlers only exist while a navigation is held.
const doNothing = () => undefined;

const openEditorField = (): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#${ITEM_FORM_ID} input`);

// The event's form, a card for each block, edited in place.
export const FormBuilder = ({
  event,
  items,
}: {
  event: EventDetail;
  items: FormItemView[];
}) => {
  const builder = useFormBuilder(event.id, items);
  const { hasChanges } = builder;
  const blocker = useBlocker({
    shouldBlockFn: () => hasChanges,
    enableBeforeUnload: hasChanges,
    withResolver: true,
  });

  const addSection = () => {
    builder.open(ADD_SECTION_ID);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Form</h2>
          <p className="text-muted-foreground text-sm">
            What guests fill in when they book. Changes are live as soon as you
            save them.
          </p>
        </div>
        <FormPreview items={items} />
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
        <Button
          className="self-start"
          id={ADD_SECTION_ID}
          onClick={addSection}
          type="button"
          variant="outline"
        >
          <PlusIcon aria-hidden="true" />
          Add section
        </Button>
      )}

      {/* Always on the page, so screen readers announce the text when it arrives. */}
      <p className="sr-only" role="status">
        {builder.news}
      </p>
      <UnsavedChangesDialog
        description="What you've changed here will be lost."
        finalFocus={openEditorField}
        onLeave={
          builder.isLeaving
            ? builder.leaveForWanted
            : (blocker.proceed ?? doNothing)
        }
        onStay={builder.isLeaving ? builder.stay : (blocker.reset ?? doNothing)}
        open={builder.isLeaving || blocker.status === "blocked"}
      />
    </div>
  );
};
