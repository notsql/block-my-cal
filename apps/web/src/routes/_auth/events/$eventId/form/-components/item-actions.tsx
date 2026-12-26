import type { FormItemView } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { EllipsisVerticalIcon, PencilIcon } from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { DeleteItemDialog } from "./delete-item-dialog";
import { actionsButtonId, editButtonId } from "./element-ids";
import type { FormBlock } from "./form-blocks";
import type { Move } from "./form-moves";
import { moveDown, moveUp } from "./form-moves";
import type { Builder } from "./use-form-builder";

// The controls of one question or section.
export const ItemActions = ({
  block,
  builder,
  item,
}: {
  // The one it is in, or heads.
  block: FormBlock;
  builder: Builder;
  item: FormItemView;
}) => {
  const [deleting, setDeleting] = useState(false);
  const isSection = item.kind === FormItemKind.Section;
  const actionsLabel = isSection ? "Section actions" : "Question actions";
  const isEditing = builder.openEditor !== null;
  const up = isEditing ? null : moveUp(builder.items, item.id);
  const down = isEditing ? null : moveDown(builder.items, item.id);

  const edit = () => {
    builder.open(editButtonId(item.id));
  };
  const duplicate = () => {
    builder.duplicate(item);
  };
  const go = (move: Move | null) => {
    if (move !== null) {
      builder.move(item.id, move.afterId);
    }
  };
  const askToDelete = () => {
    setDeleting(true);
  };
  // Looked up as the menu closes: a move may have drawn the row afresh by then.
  const actionsButton = () =>
    document.querySelector<HTMLElement>(`#${actionsButtonId(item.id)}`);

  return (
    <div className="-my-1.5 -mr-2 flex shrink-0 gap-1">
      <WithTooltip label="Edit">
        <Button
          aria-label={`Edit ${item.label}`}
          id={editButtonId(item.id)}
          onClick={edit}
          size="icon"
          variant="ghost"
        >
          <PencilIcon aria-hidden="true" />
        </Button>
      </WithTooltip>
      <DropdownMenu>
        <WithTooltip label={actionsLabel}>
          <DropdownMenuTrigger
            id={actionsButtonId(item.id)}
            render={
              <Button
                aria-label={`${actionsLabel}, ${item.label}`}
                size="icon"
                variant="ghost"
              />
            }
          >
            <EllipsisVerticalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
        </WithTooltip>
        <DropdownMenuContent
          align="end"
          className="min-w-36"
          finalFocus={actionsButton}
        >
          {isSection ? null : (
            <DropdownMenuItem onClick={duplicate}>Duplicate</DropdownMenuItem>
          )}
          <DropdownMenuItem disabled={up === null} onClick={() => go(up)}>
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem disabled={down === null} onClick={() => go(down)}>
            Move down
          </DropdownMenuItem>
          <DropdownMenuItem onClick={askToDelete} variant="destructive">
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteItemDialog
        block={block}
        builder={builder}
        item={item}
        onOpenChange={setDeleting}
        open={deleting}
      />
    </div>
  );
};
