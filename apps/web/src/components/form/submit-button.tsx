import { Button } from "@bmc/ui/components/button";

import { useFormContext } from "./form-context";

const selectSubmitting = (state: { isSubmitting: boolean }): boolean =>
  state.isSubmitting;

export const SubmitButton = ({
  label,
  pendingLabel,
}: {
  label: string;
  pendingLabel: string;
}) => {
  const form = useFormContext();

  return (
    <form.Subscribe selector={selectSubmitting}>
      {(isSubmitting: boolean) => {
        const text = isSubmitting ? pendingLabel : label;

        return (
          <Button className="h-10 px-5" disabled={isSubmitting} type="submit">
            {text}
          </Button>
        );
      }}
    </form.Subscribe>
  );
};
