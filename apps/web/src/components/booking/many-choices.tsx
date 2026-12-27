import { Checkbox } from "@bmc/ui/components/checkbox";
import { useState } from "react";

import { ChoiceOption } from "./choice-option";
import { OtherText } from "./other-text";
import { ownAnswer } from "./own-answer";

export const ManyChoices = ({
  allowOther = false,
  describedBy,
  id,
  invalid,
  onChange,
  options,
  picks,
  question,
}: {
  allowOther?: boolean;
  describedBy: string | undefined;
  id: string;
  invalid: boolean;
  onChange: (picks: string[]) => void;
  options: string[];
  picks: string[];
  question: string;
}) => {
  // What was typed here, which may read the same as an option.
  const [typed, setTyped] = useState<string | null>(null);
  const typedPick = typed !== null && picks.includes(typed) ? typed : undefined;
  const own = ownAnswer({ allowOther, options }, picks) ?? typedPick;
  const ownIndex = own === undefined ? -1 : picks.lastIndexOf(own);
  const ticked = picks.filter((_pick, index) => index !== ownIndex);

  // Kept in the question's order, whichever was ticked first, with the guest's own at the end.
  const changePick = (changed: string, checked: boolean) => {
    onChange([
      ...options.filter((option) =>
        option === changed ? checked : ticked.includes(option)
      ),
      ...(own === undefined ? [] : [own]),
    ]);
  };

  const changeOwn = (text: string | null) => {
    setTyped(text);
    onChange([
      ...options.filter((option) => ticked.includes(option)),
      ...(text === null ? [] : [text]),
    ]);
  };

  const otherId = `${id}-other`;

  return (
    <div className="text-foreground grid gap-3">
      {options.map((option, index) => {
        const optionId = `${id}-${index}`;

        return (
          <ChoiceOption id={optionId} key={option} label={option}>
            <Checkbox
              aria-invalid={invalid && own === undefined}
              checked={ticked.includes(option)}
              id={optionId}
              onCheckedChange={(checked) => changePick(option, checked)}
            />
          </ChoiceOption>
        );
      })}
      {allowOther ? (
        <ChoiceOption id={otherId} label="Other">
          <Checkbox
            aria-invalid={invalid && own === undefined}
            checked={own !== undefined}
            id={otherId}
            onCheckedChange={(checked) => changeOwn(checked ? "" : null)}
          />
        </ChoiceOption>
      ) : null}
      {own === undefined ? null : (
        <OtherText
          autoFocus={typed !== null}
          describedBy={describedBy}
          invalid={invalid}
          onChange={changeOwn}
          question={question}
          value={own}
        />
      )}
    </div>
  );
};
