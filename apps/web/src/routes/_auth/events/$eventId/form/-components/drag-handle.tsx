import { cn } from "@bmc/ui/lib/utils";
import { GripVerticalIcon } from "lucide-react";
import type { DragEvent } from "react";

import { useFinePointer } from "./use-fine-pointer";
import type { Builder } from "./use-form-builder";

// Sits in the row's gutter, a direct child of the row: the row is what is seen moving. The
// row's menu moves it from the keyboard or by touch.
export const DragHandle = ({
  drag,
  itemId,
}: {
  drag: Builder["drag"];
  itemId: string;
}) => {
  const isFine = useFinePointer();
  const start = (event: DragEvent<HTMLElement>) => {
    drag.start(event, itemId);
  };

  if (!isFine) {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "text-muted-foreground absolute inset-y-0 left-0 flex w-5 items-center justify-center opacity-0 transition-opacity sm:w-8 md:w-6",
        drag.off
          ? "group-hover/item:opacity-50"
          : "cursor-grab group-focus-within/item:opacity-100 group-hover/item:opacity-100 active:cursor-grabbing"
      )}
      draggable={!drag.off}
      onDragEnd={drag.end}
      onDragStart={start}
    >
      <GripVerticalIcon className="size-4" />
    </span>
  );
};
