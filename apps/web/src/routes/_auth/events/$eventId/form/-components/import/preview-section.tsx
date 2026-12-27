import type { FormItem } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { Checkbox } from "@bmc/ui/components/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@bmc/ui/components/collapsible";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@bmc/ui/components/field";
import { ChevronDownIcon } from "lucide-react";

import type { FormSection } from "@/components/booking/form-answers";

import { PreviewItem } from "./preview-item";
import { MIXED_CLASS, questionCount } from "./section-tick";

// A section and the questions in it, which are ticked with it and can be folded away.
export const PreviewSection = ({
  isTicked,
  onCheckedChange,
  questions,
  section,
}: FormSection & {
  isTicked: (item: FormItem) => boolean;
  onCheckedChange: (ids: string[], checked: boolean) => void;
}) => {
  const { id, label } = section;
  const countId = `${id}-count`;
  const hasQuestions = questions.length > 0;
  // One without questions is ticked by itself.
  const rows = hasQuestions ? questions : [section];
  const ticked = rows.filter(isTicked).length;
  const checked = ticked === rows.length;

  const change = (next: boolean) => {
    onCheckedChange(
      rows.map((row) => row.id),
      next
    );
  };

  return (
    <li>
      <Collapsible defaultOpen>
        <div className="flex items-start gap-2 px-5 py-4">
          <Field orientation="horizontal">
            <Checkbox
              aria-describedby={countId}
              checked={checked}
              className={MIXED_CLASS}
              id={id}
              indeterminate={ticked > 0 && !checked}
              onCheckedChange={change}
            />
            <FieldContent className="min-w-0 flex-row flex-wrap items-baseline gap-x-2">
              <FieldLabel className="font-semibold wrap-anywhere" htmlFor={id}>
                {label}
              </FieldLabel>
              <FieldDescription className="tabular-nums" id={countId}>
                {hasQuestions
                  ? questionCount(ticked, questions.length)
                  : "Section"}
              </FieldDescription>
            </FieldContent>
          </Field>
          {hasQuestions ? (
            <CollapsibleTrigger
              render={
                <Button
                  aria-label={`Questions in ${label}`}
                  className="group -my-1.5 -mr-2 shrink-0"
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                />
              }
            >
              <ChevronDownIcon
                aria-hidden="true"
                className="text-muted-foreground transition-transform group-data-panel-open:rotate-180"
              />
            </CollapsibleTrigger>
          ) : null}
        </div>
        {hasQuestions ? (
          <CollapsibleContent>
            <ul className="divide-y border-t pl-7">
              {questions.map((question) => (
                <PreviewItem
                  checked={isTicked(question)}
                  item={question}
                  key={question.id}
                  onCheckedChange={onCheckedChange}
                />
              ))}
            </ul>
          </CollapsibleContent>
        ) : null}
      </Collapsible>
    </li>
  );
};
