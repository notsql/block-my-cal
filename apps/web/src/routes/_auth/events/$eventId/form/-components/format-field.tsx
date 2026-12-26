import { useRef } from "react";

import { useFieldContext } from "@/components/form/form-context";

import { CUSTOM, FORMAT_CHOICES } from "./answer-format";
import { ITEM_FORM_ID } from "./element-ids";
import { SelectField } from "./select-field";

const exampleField = (): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#${ITEM_FORM_ID} input[name=example]`);

export const FormatField = ({ autoFocus }: { autoFocus: boolean }) => {
  const { state } = useFieldContext<string>();
  const before = useRef(state.value);

  // Picking Custom goes on to its example. Closing the list otherwise stays at the select.
  const focusAfter = (): HTMLElement | true => {
    const hasPickedCustom = state.value === CUSTOM && before.current !== CUSTOM;
    before.current = state.value;

    return (hasPickedCustom ? exampleField() : null) ?? true;
  };

  return (
    <SelectField
      autoFocus={autoFocus}
      finalFocus={focusAfter}
      items={FORMAT_CHOICES}
      label="Answer format"
    />
  );
};
