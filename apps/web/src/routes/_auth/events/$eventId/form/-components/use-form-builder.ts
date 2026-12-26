import type { FormItemView } from "@bmc/models/form-item";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import {
  ADD_SECTION_ID,
  actionsButtonId,
  addButtonId,
  editButtonId,
} from "./element-ids";
import { formBlocks, movedMessage } from "./form-blocks";
import { applyMove } from "./form-moves";
import { useFocusReturn } from "./use-focus-return";
import { useItemDrag } from "./use-item-drag";
import { useMoveItem } from "./use-move-item";
import { useRefreshForm } from "./use-refresh-form";

// The form being built: which editor is open, and what each row's controls do. An editor goes
// by the ID of the button that opens it.
export const useFormBuilder = (eventId: string, items: FormItemView[]) => {
  const [opened, setOpened] = useState<string | null>(null);
  // The editor asked for while the open one has changes.
  const [wanted, setWanted] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [news, setNews] = useState("");
  const focus = useFocusReturn(items);
  const refresh = useRefreshForm();
  const blocks = formBlocks(items);

  // An item deleted by someone else meanwhile takes its editor with it.
  const editors = [
    ADD_SECTION_ID,
    ...blocks.map(({ id }) => addButtonId(id)),
    ...items.map(({ id }) => editButtonId(id)),
  ];
  const openEditor =
    opened !== null && editors.includes(opened) ? opened : null;

  const mover = useMoveItem(eventId, (itemId) => {
    setNews("");
    focus.keepThroughChange(actionsButtonId(itemId));
  });
  const duplicator = useMutation(
    orpc.form.create.mutationOptions({
      onSuccess: refresh,
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't duplicate the question."));
      },
    })
  );

  const open = (editor: string) => {
    if (openEditor !== null && hasChanges) {
      setWanted(editor);
      return;
    }

    focus.forget();
    setOpened(editor);
  };
  const close = (focusId: string) => {
    focus.focusOn(focusId);
    setOpened(null);
  };
  const leaveForWanted = () => {
    setOpened(wanted);
    setWanted(null);
  };
  const stay = () => {
    setWanted(null);
  };

  const sendMove = (itemId: string, afterId: string | null) => {
    setNews(movedMessage(applyMove(items, itemId, afterId), itemId));
    mover.mutate({ eventId, itemId, afterId });
  };
  const move = (itemId: string, afterId: string | null) => {
    focus.keepThroughChange(actionsButtonId(itemId));
    sendMove(itemId, afterId);
  };
  const duplicate = ({
    answerCount: _count,
    id,
    ...settings
  }: FormItemView) => {
    duplicator.mutate({ eventId, afterId: id, ...settings });
  };

  const drag = useItemDrag({
    blocks,
    items,
    off: openEditor !== null,
    onMove: sendMove,
  });

  return {
    blocks,
    close,
    drag,
    duplicate,
    eventId,
    hasChanges,
    isLeaving: wanted !== null,
    items,
    keepFocus: focus.keepThroughChange,
    leaveForWanted,
    move,
    news,
    open,
    openEditor,
    setHasChanges,
    stay,
  };
};

export type Builder = ReturnType<typeof useFormBuilder>;
