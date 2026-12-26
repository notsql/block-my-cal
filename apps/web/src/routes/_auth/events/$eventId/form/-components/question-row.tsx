import type { FormItemView } from "@bmc/models/form-item";
import { cn } from "@bmc/ui/lib/utils";
import { useId, useRef } from "react";

import { QuestionField } from "@/components/booking/question-field";

import { answerPlaceholder, describeQuestion } from "./describe-question";
import { DragHandle } from "./drag-handle";
import { EditButton } from "./edit-button";
import { editButtonId } from "./element-ids";
import type { FormBlock } from "./form-blocks";
import { ItemActions } from "./item-actions";
import { ItemForm } from "./item-form";
import { LandingLine } from "./landing-line";
import type { Builder } from "./use-form-builder";

const doNothing = () => undefined;

// A question as guests see it, which opens to be edited.
export const QuestionRow = ({
  block,
  builder,
  item,
}: {
  block: FormBlock;
  builder: Builder;
  item: FormItemView;
}) => {
  const { drag } = builder;
  const descriptionId = useId();
  const helpRef = useRef<HTMLParagraphElement>(null);
  const editorId = editButtonId(item.id);

  if (builder.openEditor === editorId) {
    return (
      <li className="bg-muted/50 px-5 py-4 sm:px-8 md:px-6">
        <ItemForm builder={builder} item={item} openerId={editorId} />
      </li>
    );
  }

  return (
    <li
      className={cn(
        "group/item relative flex items-start gap-3 px-5 py-4 sm:px-8 md:px-6",
        drag.dragged === item.id && "opacity-50"
      )}
      {...drag.rowProps(item.id)}
    >
      <EditButton
        builder={builder}
        describedBy={descriptionId}
        editorId={editorId}
        name={item.label}
        subtextRef={helpRef}
      />
      <DragHandle drag={drag} itemId={item.id} />
      <div className="pointer-events-none relative min-w-0 flex-1" inert>
        <QuestionField
          error={undefined}
          helpRef={helpRef}
          isLarge
          item={item}
          onChange={doNothing}
          placeholder={answerPlaceholder(item)}
          value={undefined}
        />
      </div>
      <span hidden id={descriptionId}>
        {describeQuestion(item)}
      </span>
      <ItemActions block={block} builder={builder} item={item} />
      {drag.landsAfter(item.id) ? <LandingLine /> : null}
    </li>
  );
};
