import type { FormItem } from "@bmc/models/form-item";
import type { ImportedForm } from "@bmc/models/imported-form";
import { Button } from "@bmc/ui/components/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { toast } from "sonner";

import { formSections } from "@/components/booking/form-answers";
import { FormAlert } from "@/components/form/form-alert";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { useRefreshForm } from "../use-refresh-form";
import { LeftOut } from "./left-out";
import { PreviewItem } from "./preview-item";
import { PreviewMessage } from "./preview-message";
import { PreviewSection } from "./preview-section";
import { useMessageChoice } from "./use-message-choice";
import { wantedItems } from "./wanted-items";
import { Working } from "./working";

const COULD_NOT_ADD =
  "We couldn't add the questions. Check your connection and try again.";

export const ImportPreview = ({
  eventId,
  form,
  onAdded,
  onCancel,
  onChooseAnother,
}: {
  eventId: string;
  form: ImportedForm;
  onAdded: () => void;
  onCancel: () => void;
  onChooseAnother: () => void;
}) => {
  const id = useId();
  const queryClient = useQueryClient();
  const refresh = useRefreshForm();
  const message = useMessageChoice(eventId, form.message);
  const [unticked, setUnticked] = useState<string[]>([]);
  // Two items can be the same in every way, so each goes by its place.
  const rows = form.items.map((item, index) => ({
    ...item,
    id: `${id}-${index}`,
  }));
  const grouped = formSections(rows);
  const isTicked = (row: FormItem) => !unticked.includes(row.id);
  const wanted = wantedItems(grouped, isTicked);
  const isEmpty = rows.length === 0 && form.message === "";
  const save = useMutation(
    orpc.form.import.mutationOptions({
      // Fails when offline, rather than waiting where the dialog cannot be closed.
      networkMode: "always",
      onSuccess: async (_added, sent) => {
        await Promise.all([
          refresh(),
          sent.message === undefined
            ? undefined
            : queryClient.invalidateQueries({
                queryKey: orpc.event.get.key({ input: { eventId } }),
              }),
        ]);
        toast.success(
          sent.items.length === 0 ? "Message added" : "Questions added"
        );
      },
    })
  );

  const tick = (rowIds: string[], checked: boolean) => {
    setUnticked((current) => {
      const others = current.filter((other) => !rowIds.includes(other));

      return checked ? others : [...others, ...rowIds];
    });
  };

  const add = () => {
    save.mutate(
      {
        eventId,
        title: form.title,
        items: wanted.map(({ id: _id, ...item }) => item),
        ...(message.checked ? { message: form.message } : {}),
      },
      // Not called once this has gone, so a late answer cannot take anyone off another page.
      { onSuccess: onAdded }
    );
  };

  if (message.isWaiting) {
    return <Working message="Reading the form…" />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold wrap-anywhere">{form.title}</h3>
        <p className="text-muted-foreground text-sm">
          {rows.length === 0
            ? "This form has no questions we can import."
            : "Name, email and times are always asked, so untick any questions for those. If bookings are open, guests see new questions as soon as you add them."}
        </p>
      </div>

      {isEmpty ? null : (
        <ul className="divide-y rounded-xl border">
          {form.message === "" ? null : (
            <PreviewMessage
              checked={message.checked}
              message={form.message}
              onCheckedChange={message.setChecked}
              replaces={message.replaces}
            />
          )}
          {grouped.details.map((row) => (
            <PreviewItem
              checked={isTicked(row)}
              item={row}
              key={row.id}
              onCheckedChange={tick}
            />
          ))}
          {grouped.sections.map(({ questions, section }) => (
            <PreviewSection
              isTicked={isTicked}
              key={section.id}
              onCheckedChange={tick}
              questions={questions}
              section={section}
            />
          ))}
        </ul>
      )}

      {form.skipped.length === 0 ? null : <LeftOut skipped={form.skipped} />}

      <FormAlert
        message={save.error ? errorMessage(save.error, COULD_NOT_ADD) : null}
      />

      <div className="flex flex-wrap gap-2">
        {isEmpty ? null : (
          <Button
            disabled={
              (wanted.length === 0 && !message.checked) || save.isPending
            }
            onClick={add}
            type="button"
          >
            Add to form
          </Button>
        )}
        <Button
          disabled={save.isPending}
          onClick={onChooseAnother}
          type="button"
          variant="outline"
        >
          Choose another form
        </Button>
        <Button
          disabled={save.isPending}
          onClick={onCancel}
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
      </div>
    </div>
  );
};
