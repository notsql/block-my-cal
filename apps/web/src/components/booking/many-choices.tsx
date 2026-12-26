import { Checkbox } from "@bmc/ui/components/checkbox";

import { ChoiceOption } from "./choice-option";

export const ManyChoices = ({
  id,
  invalid,
  onChange,
  options,
  picks,
}: {
  id: string;
  invalid: boolean;
  onChange: (picks: string[]) => void;
  options: string[];
  picks: string[];
}) => {
  // Kept in the question's order, whichever was ticked first.
  const changePick = (changed: string, checked: boolean) => {
    onChange(
      options.filter((option) =>
        option === changed ? checked : picks.includes(option)
      )
    );
  };

  return (
    <div className="text-foreground grid gap-2">
      {options.map((option, index) => {
        const optionId = `${id}-${index}`;

        return (
          <ChoiceOption id={optionId} key={option} label={option}>
            <Checkbox
              aria-invalid={invalid}
              checked={picks.includes(option)}
              id={optionId}
              onCheckedChange={(checked) => changePick(option, checked)}
            />
          </ChoiceOption>
        );
      })}
    </div>
  );
};
