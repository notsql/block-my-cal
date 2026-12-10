import { Button } from "@bmc/ui/components/button";

import { useFormContext } from "./form-context";

const selectSubmitting = (state: { isSubmitting: boolean }): boolean =>
  state.isSubmitting;

export const SubmitButton = ({
  disabled = false,
  label,
  pendingLabel,
}: {
  disabled?: boolean;
  label: string;
  pendingLabel: string;
}) => {
  const form = useFormContext();

  return (
    <form.Subscribe selector={selectSubmitting}>
      {(isSubmitting: boolean) => {
        const text = isSubmitting ? pendingLabel : label;

        return (
          <Button disabled={disabled || isSubmitting} type="submit">
            {text}
          </Button>
        );
      }}
    </form.Subscribe>
  );
};
