import type { FormItemView } from "@bmc/models/form-item";
import { cn } from "@bmc/ui/lib/utils";
import { useRef } from "react";

import { DragHandle } from "./drag-handle";
import { EditButton } from "./edit-button";
import { editButtonId } from "./element-ids";
import type { FormBlock } from "./form-blocks";
import { ItemActions } from "./item-actions";
import { ItemForm } from "./item-form";
import { LandingLine } from "./landing-line";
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
  const descriptionRef = useRef<HTMLParagraphElement>(null);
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
        editorId={editorId}
        name={section.label}
        subtextRef={descriptionRef}
      />
      <DragHandle drag={drag} itemId={section.id} />
      <div className="pointer-events-none relative flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="text-lg font-semibold wrap-break-word">
          {section.label}
        </h3>
        {section.description === "" ? null : (
          <p
            className="text-muted-foreground max-w-prose wrap-break-word whitespace-pre-line"
            ref={descriptionRef}
          >
            {section.description}
          </p>
        )}
      </div>
      <ItemActions block={block} builder={builder} item={section} />
      {drag.landsAfter(section.id) ? <LandingLine /> : null}
    </div>
  );
};
