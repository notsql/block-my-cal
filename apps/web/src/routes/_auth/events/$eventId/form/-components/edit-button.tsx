import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import type { MouseEvent, PointerEvent, RefObject } from "react";
import { useEffect, useRef } from "react";

import { isOver } from "./is-over";
import { findPiece, markPiece } from "./pointed-piece";
import { clickedField } from "./start-field";
import type { Builder } from "./use-form-builder";

// Covers its whole row, so anywhere on it opens the editor. It comes first in the row: what
// follows is positioned, which puts it on top. The ring is drawn inside, as the card clips.
// The row's content gets no pointer events, so this also marks the piece of it pointed at.
export const EditButton = ({
  builder,
  className,
  describedBy,
  editorId,
  name,
  optionsRef,
  subtextRef,
}: {
  builder: Builder;
  className?: string;
  describedBy?: string;
  editorId: string;
  // What it edits.
  name: string;
  // What holds the options, if it has any to edit, which a click opens the editor at.
  optionsRef?: RefObject<HTMLElement | null>;
  // The text under the title, if any, which a click opens the editor at.
  subtextRef?: RefObject<HTMLElement | null>;
}) => {
  const buttonRef = useRef<HTMLButtonElement>(null);

  const clearMark = () => {
    const row = buttonRef.current?.parentElement;

    if (row) {
      markPiece(row);
    }
  };

  // A new render may have moved the pieces from under the pointer.
  useEffect(clearMark);

  const markPointed = (event: PointerEvent) => {
    const row = event.currentTarget.parentElement;

    if (row === null || event.pointerType === "touch") {
      return;
    }

    markPiece(
      row,
      findPiece(row, (piece) => isOver(event, piece))
    );
  };

  const edit = (event: MouseEvent) => {
    builder.open(
      editorId,
      clickedField(
        event,
        subtextRef?.current ?? null,
        optionsRef?.current ?? null
      )
    );
  };

  return (
    <Button
      aria-describedby={describedBy}
      aria-label={`Edit ${name}`}
      className={cn(
        "absolute inset-0 size-full cursor-pointer rounded-none bg-clip-border hover:bg-transparent focus-visible:ring-inset active:not-aria-[haspopup]:translate-y-0 dark:hover:bg-transparent",
        className
      )}
      id={editorId}
      onClick={edit}
      onPointerLeave={clearMark}
      onPointerMove={markPointed}
      ref={buttonRef}
      type="button"
      variant="ghost"
    />
  );
};
