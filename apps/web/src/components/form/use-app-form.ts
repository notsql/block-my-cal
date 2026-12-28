import { createFormHook } from "@tanstack/react-form";

import { ChoiceField } from "./choice-field";
import { CodeField } from "./code-field";
import { DateField } from "./date-field";
import { fieldContext, formContext } from "./form-context";
import { NumberField } from "./number-field";
import { RichTextField } from "./rich-text-field";
import { SubmitButton } from "./submit-button";
import { SwitchField } from "./switch-field";
import { TextAreaField } from "./text-area-field";
import { TextField } from "./text-field";
import { TimeField } from "./time-field";
import { TimeZoneField } from "./time-zone-field";

// Every form in the app: fields come from here, so they all look and behave alike.
export const { useAppForm, withFieldGroup, withForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    ChoiceField,
    CodeField,
    DateField,
    NumberField,
    RichTextField,
    SwitchField,
    TextAreaField,
    TextField,
    TimeField,
    TimeZoneField,
  },
  formComponents: { SubmitButton },
});
