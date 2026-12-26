import type { FormItemView } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import type { MouseEvent, RefObject } from "react";
import { editButtonId } from "./element-ids";
import { isClickOn } from "./is-click-on";
import type { Builder } from "./use-form-builder";

// Covers its whole row, so anywhere on it opens the editor. It comes first in the row: what
// follows is positioned, which puts it on top. The ring is drawn inside, as the card clips.
export const EditButton = ({
  builder,
  className,
  describedBy,
  item,
  subtextRef,
}: {
  builder: Builder;
  className?: string;
  describedBy?: string;
  item: FormItemView;
  // The text under the title, which a click opens the editor at.
  subtextRef: RefObject<HTMLElement | null>;
}) => {
  const editorId = editButtonId(item.id);
  const edit = (event: MouseEvent) => {
    builder.open(editorId, isClickOn(event, subtextRef.current));
  };

  return (
    <Button
      aria-describedby={describedBy}
      aria-label={`Edit ${item.label}`}
      className={cn(
        "hover:bg-muted/50 absolute inset-0 size-full cursor-pointer rounded-none bg-clip-border focus-visible:ring-inset active:not-aria-[haspopup]:translate-y-0",
        className
      )}
      id={editorId}
      onClick={edit}
      type="button"
      variant="ghost"
    />
  );
};
