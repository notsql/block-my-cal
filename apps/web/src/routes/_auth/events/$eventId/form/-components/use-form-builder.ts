import type { FormItemView } from "@bmc/models/form-item";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { eventFacts } from "@/components/booking/event-fact";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import {
  ADD_SECTION_ID,
  actionsButtonId,
  addButtonId,
  EVENT_NAME_ID,
  editButtonId,
  factButtonId,
  ITEM_FORM_ID,
  MESSAGE_ID,
} from "./element-ids";
import { formBlocks, movedMessage } from "./form-blocks";
import { applyMove } from "./form-moves";
import { useFocusReturn } from "./use-focus-return";
import { useItemDrag } from "./use-item-drag";
import { useMoveItem } from "./use-move-item";
import { useRefreshForm } from "./use-refresh-form";

interface Opened {
  // Goes by the ID of the button that opens it.
  editor: string;
  // Starts at the help text or description, rather than the title.
  startsAtSubtext: boolean;
}

// The form being built: which editor is open, and what each row's controls do.
export const useFormBuilder = (event: EventDetail, items: FormItemView[]) => {
  const { id: eventId } = event;
  const [opened, setOpened] = useState<Opened | null>(null);
  // The editor to open once the one before it closes.
  const next = useRef<Opened | null>(null);
  const [news, setNews] = useState("");
  const focus = useFocusReturn(items);
  const refresh = useRefreshForm();
  const blocks = formBlocks(items);

  // What someone else takes away meanwhile, an item or the deadline, takes its editor with it.
  const editors = [
    EVENT_NAME_ID,
    ...eventFacts(event).map(factButtonId),
    MESSAGE_ID,
    ADD_SECTION_ID,
    ...blocks.map(({ id }) => addButtonId(id)),
    ...items.map(({ id }) => editButtonId(id)),
  ];
  const openEditor =
    opened !== null && editors.includes(opened.editor) ? opened.editor : null;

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

  const switchTo = (chosen: Opened) => {
    next.current = null;
    focus.forget();
    setOpened(chosen);
  };
  // An editor already open saves first, and closes if it can.
  const open = (editor: string, startsAtSubtext = false) => {
    const chosen = { editor, startsAtSubtext };

    if (openEditor === null) {
      switchTo(chosen);
      return;
    }

    next.current = chosen;
    document
      .querySelector<HTMLFormElement>(`#${ITEM_FORM_ID}`)
      ?.requestSubmit();
  };
  // Makes way for the editor chosen, unless someone else has deleted its item meanwhile.
  // Without one, focus goes to the element given, or stays where it is.
  const close = (focusId?: string) => {
    const chosen = next.current;

    if (
      chosen !== null &&
      document.querySelector(`#${chosen.editor}`) !== null
    ) {
      switchTo(chosen);
      return;
    }

    next.current = null;
    setOpened(null);

    if (focusId !== undefined) {
      focus.focusOn(focusId);
    }
  };
  // What is open could not be saved, so it stays. Says whether that dropped a choice.
  const stay = (): boolean => {
    const hadChoice = next.current !== null;
    next.current = null;

    return hadChoice;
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
    items,
    keepFocus: focus.keepThroughChange,
    move,
    news,
    open,
    openEditor,
    setNews,
    startsAtSubtext: opened?.startsAtSubtext ?? false,
    stay,
  };
};

export type Builder = ReturnType<typeof useFormBuilder>;
