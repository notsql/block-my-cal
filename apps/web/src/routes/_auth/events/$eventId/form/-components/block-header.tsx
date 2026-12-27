import type { FormItemView } from "@bmc/models/form-item";
import { cn } from "@bmc/ui/lib/utils";
import { useId, useRef } from "react";

import { FormMessage } from "@/components/booking/form-message";

import { DragHandle } from "./drag-handle";
import { EditButton } from "./edit-button";
import { editButtonId } from "./element-ids";
import type { FormBlock } from "./form-blocks";
import { ItemActions } from "./item-actions";
import { ItemForm } from "./item-form";
import { LandingLine } from "./landing-line";
import { POINTED_TEXT } from "./pointed-piece";
import type { Builder } from "./use-form-builder";

// A section's title and description, with its controls.
export const BlockHeader = ({
  block,
  builder,
  section,
}: {
  block: FormBlock;
  builder: Builder;
  section: FormItemView;
}) => {
  const { drag } = builder;
  const descriptionRef = useRef<HTMLDivElement>(null);
  const descriptionId = useId();
  const { description } = section;
  const editorId = editButtonId(section.id);

  if (builder.openEditor === editorId) {
    return (
      <div className="bg-muted/50 px-5 py-4 sm:px-8 md:px-6">
        <ItemForm
          builder={builder}
          isSection
          item={section}
          openerId={editorId}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group/item relative flex items-start gap-3 px-5 py-4 sm:px-8 md:px-6",
        drag.dragged === section.id && "opacity-50"
      )}
      {...drag.rowProps(section.id)}
    >
      {/* The top of the card, so it is as round. */}
      <EditButton
        builder={builder}
        className="md:rounded-t-xl"
        describedBy={description === "" ? undefined : descriptionId}
        editorId={editorId}
        name={section.label}
        subtextRef={descriptionRef}
      />
      <DragHandle drag={drag} itemId={section.id} />
      <div className="pointer-events-none relative flex min-w-0 flex-1 flex-col gap-1">
        <h3
          className={cn("text-lg font-semibold wrap-break-word", POINTED_TEXT)}
          data-piece
        >
          {section.label}
        </h3>
        {description === "" ? null : (
          <>
            {/* Screen readers skip what is inert, so they get the text from here. */}
            <div hidden id={descriptionId}>
              <FormMessage message={description} />
            </div>
            {/* Its links are only for guests: a click anywhere opens the editor. */}
            <div
              className={cn("max-w-prose", POINTED_TEXT)}
              data-piece
              inert
              ref={descriptionRef}
            >
              <FormMessage
                className="text-muted-foreground"
                message={description}
              />
            </div>
          </>
        )}
      </div>
      <ItemActions block={block} builder={builder} item={section} />
      {drag.landsAfter(section.id) ? <LandingLine /> : null}
    </div>
  );
};
