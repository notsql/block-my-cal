import { revalidateLogic } from "@tanstack/react-form";

import { EventFact } from "@/components/booking/event-fact";
import { useAppForm } from "@/components/form/use-app-form";

import type { EventDetail } from "../../-components/event-detail";
import { EditorForm } from "./editor-form";
import { factButtonId, ITEM_FORM_ID } from "./element-ids";
import { FactFields } from "./fact-fields";
import { factChanges, factSchema, factValues } from "./fact-values";
import type { Builder } from "./use-form-builder";
import { useSaveSettings } from "./use-save-settings";

// Where focus starts: the field's own control, or what is chosen in a group.
const STARTS_AT: Record<EventFact, string> = {
  [EventFact.Dates]: `#${ITEM_FORM_ID} #startsOn`,
  [EventFact.Length]: `#${ITEM_FORM_ID} [aria-pressed=true]`,
  [EventFact.Format]: `#${ITEM_FORM_ID} [role=radio][aria-checked=true]`,
  [EventFact.TimeZone]: `#${ITEM_FORM_ID} #timeZone`,
  [EventFact.Deadline]: `#${ITEM_FORM_ID} #bulkDeadline`,
};

// Edits one of the event's facts in its place, leaving its other settings as they are.
export const FactForm = ({
  builder,
  event,
  fact,
}: {
  builder: Builder;
  event: EventDetail;
  fact: EventFact;
}) => {
  const { editorProps, save, showProblem } = useSaveSettings({
    builder,
    event,
    openerId: factButtonId(fact),
    startsAt: STARTS_AT[fact],
  });

  const form = useAppForm({
    defaultValues: factValues(event),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: factSchema },
    onSubmit: async ({ value }) => {
      await save(factChanges(fact, value));
    },
    onSubmitInvalid: showProblem,
  });

  return (
    <EditorForm {...editorProps} form={form}>
      <FactFields fact={fact} form={form} />
    </EditorForm>
  );
};
