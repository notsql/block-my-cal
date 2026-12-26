import type { FormItemView } from "@bmc/models/form-item";
import { Field, FieldGroup, FieldLabel } from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import { useId } from "react";

import { formSections } from "@/components/booking/form-answers";
import { QuestionFields } from "@/components/booking/question-fields";
import { useAnswers } from "@/components/booking/use-answers";

export const PreviewFields = ({ items }: { items: FormItemView[] }) => {
  const id = useId();
  const { answers, change, errors } = useAnswers(items);
  const { details, sections } = formSections(items);

  return (
    <div className="flex flex-col gap-6">
      <FieldGroup className="gap-6">
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
          <Input autoComplete="off" id={`${id}-name`} type="text" />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
          <Input autoComplete="off" id={`${id}-email`} type="email" />
        </Field>
      </FieldGroup>
      {details.length === 0 ? null : (
        <QuestionFields
          answers={answers}
          errors={errors}
          items={details}
          onChange={change}
        />
      )}
      {sections.map(({ questions, section }) => (
        <section
          aria-label={section.label}
          className="flex flex-col gap-6 border-t pt-6"
          key={section.id}
        >
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold wrap-break-word">
              {section.label}
            </h3>
            {section.description === "" ? null : (
              <p className="text-muted-foreground max-w-prose wrap-break-word whitespace-pre-line">
                {section.description}
              </p>
            )}
          </div>
          {questions.length === 0 ? null : (
            <QuestionFields
              answers={answers}
              errors={errors}
              items={questions}
              onChange={change}
            />
          )}
        </section>
      ))}
    </div>
  );
};
