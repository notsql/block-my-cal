import type { FormItemView } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";

import { editButtonId } from "./element-ids";
import type { Builder } from "./use-form-builder";

// Covers its whole row, so anywhere on it opens the editor. It comes first in the row: what
// follows is positioned, which puts it on top. The ring is drawn inside, as the card clips.
export const EditButton = ({
  builder,
  className,
  describedBy,
  item,
}: {
  builder: Builder;
  className?: string;
  describedBy?: string;
  item: FormItemView;
}) => {
  const editorId = editButtonId(item.id);
  const edit = () => {
    builder.open(editorId);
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
