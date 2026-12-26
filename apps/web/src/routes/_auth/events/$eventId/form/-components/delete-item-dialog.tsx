import type { FormItemView } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@bmc/ui/components/alert-dialog";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { deleteQuestionText, deleteSectionText } from "./delete-messages";
import { ADD_SECTION_ID, actionsButtonId, addButtonId } from "./element-ids";
import type { FormBlock } from "./form-blocks";
import type { Builder } from "./use-form-builder";
import { useRefreshForm } from "./use-refresh-form";

// Goes from the page with its item, so there is nothing to close once that is deleted.
export const DeleteItemDialog = ({
  block,
  builder,
  item,
  onOpenChange,
  open,
}: {
  block: FormBlock;
  builder: Builder;
  item: FormItemView;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => {
  const refresh = useRefreshForm();
  const isSection = item.kind === FormItemKind.Section;
  const noun = isSection ? "section" : "question";
  const takesQuestions = isSection && block.questions.length > 0;

  const addId = isSection ? ADD_SECTION_ID : addButtonId(block.id);
  // Looked up as the dialog goes: once deleted, the item's own button has gone too.
  const focusAfter = () =>
    document.querySelector<HTMLElement>(`#${actionsButtonId(item.id)}`) ??
    document.querySelector<HTMLElement>(`#${addId}`);

  const remove = useMutation(
    orpc.form.remove.mutationOptions({
      onSuccess: async () => {
        builder.keepFocus(addId);
        await refresh();
      },
      onError: (error) => {
        toast.error(errorMessage(error, `We couldn't delete the ${noun}.`));
        onOpenChange(false);
      },
    })
  );
  const confirm = () => {
    remove.mutate({ eventId: builder.eventId, itemId: item.id });
  };

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogContent finalFocus={focusAfter}>
        <AlertDialogHeader>
          <AlertDialogTitle className="max-w-full wrap-break-word">
            Delete "{item.label}"{takesQuestions ? " and its questions" : null}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isSection
              ? deleteSectionText(block.questions)
              : deleteQuestionText(item)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep {noun}</AlertDialogCancel>
          <AlertDialogAction
            disabled={remove.isPending}
            onClick={confirm}
            variant="destructive"
          >
            {remove.isPending ? <Spinner /> : null}
            Delete {noun}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
