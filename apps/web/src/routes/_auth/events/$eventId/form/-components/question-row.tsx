import type { FormItemView } from "@bmc/models/form-item";
import { Badge } from "@bmc/ui/components/badge";
import { cn } from "@bmc/ui/lib/utils";

import { DragHandle } from "./drag-handle";
import { editButtonId } from "./element-ids";
import type { FormBlock } from "./form-blocks";
import { ItemActions } from "./item-actions";
import { ItemForm } from "./item-form";
import { kindLabel } from "./kind-labels";
import { LandingLine } from "./landing-line";
import type { Builder } from "./use-form-builder";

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
  const editorId = editButtonId(item.id);

  if (builder.openEditor === editorId) {
    return (
      <li className="px-5 py-4 sm:px-8 md:px-6">
        <ItemForm builder={builder} item={item} openerId={editorId} />
      </li>
    );
  }

  return (
    <li
      className={cn(
        "relative flex items-start gap-3 px-5 py-3 sm:px-8 md:px-6",
        drag.dragged === item.id && "opacity-50"
      )}
      {...drag.rowProps(item.id)}
    >
      <DragHandle drag={drag} itemId={item.id} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 font-medium wrap-break-word">
            {item.label}
          </span>
          {item.required ? <Badge variant="secondary">Required</Badge> : null}
        </div>
        <span className="text-muted-foreground">{kindLabel(item.kind)}</span>
        {item.options.length === 0 ? null : (
          <ul className="text-muted-foreground list-disc pl-5">
            {item.options.map((option) => (
              <li className="wrap-break-word" key={option}>
                {option}
              </li>
            ))}
          </ul>
        )}
      </div>
      <ItemActions block={block} builder={builder} item={item} />
      {drag.landsAfter(item.id) ? <LandingLine /> : null}
    </li>
  );
};
