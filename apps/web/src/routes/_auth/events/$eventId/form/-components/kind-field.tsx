import type { FormItemKind } from "@bmc/models/form-item";

import { QUESTION_KINDS } from "./kind-labels";
import { SelectField } from "./select-field";

export const KindField = ({ isFixed }: { isFixed: boolean }) => (
  <SelectField<FormItemKind>
    description={
      isFixed
        ? "Guests have answered this, so its type can't change."
        : undefined
    }
    disabled={isFixed}
    isLabelHidden
    items={QUESTION_KINDS}
    label="Type"
  />
);
