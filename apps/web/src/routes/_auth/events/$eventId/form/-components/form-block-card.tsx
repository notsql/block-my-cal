import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { PlusIcon } from "lucide-react";

import { AlwaysAskedRow } from "./always-asked-row";
import { BlockHeader } from "./block-header";
import { addButtonId } from "./element-ids";
import type { FormBlock } from "./form-blocks";
import { FormCard } from "./form-card";
import { ItemForm } from "./item-form";
import { LandingLine } from "./landing-line";
import { QuestionRow } from "./question-row";
import type { Builder } from "./use-form-builder";

// The guest's details or one section, ending with a way to add a question to it.
export const FormBlockCard = ({
  block,
  builder,
}: {
  block: FormBlock;
  builder: Builder;
}) => {
  const { drag } = builder;
  const { heading, id, lastId, questions, section } = block;
  const addId = addButtonId(id);

  const add = () => {
    builder.open(addId);
  };

  return (
    <section aria-label={heading} className="relative">
      <FormCard>
        {section === null ? (
          <h3 className="px-5 pt-4 pb-2 text-lg font-semibold sm:px-8 md:px-6">
            {heading}
          </h3>
        ) : (
          <BlockHeader block={block} builder={builder} section={section} />
        )}
        <ul className="empty:hidden">
          {section === null ? (
            <>
              <AlwaysAskedRow drag={drag} label="Name" />
              <AlwaysAskedRow drag={drag} isLast label="Email" />
            </>
          ) : null}
          {questions.map((item) => (
            <QuestionRow
              block={block}
              builder={builder}
              item={item}
              key={item.id}
            />
          ))}
        </ul>
        <div
          className={cn(
            "border-t",
            builder.openEditor === addId &&
              "bg-muted/50 px-5 py-4 sm:px-8 md:px-6"
          )}
          {...drag.placeProps(lastId)}
        >
          {builder.openEditor === addId ? (
            <ItemForm afterId={lastId} builder={builder} openerId={addId} />
          ) : (
            <Button
              aria-label={`Add question to ${heading}`}
              className="text-muted-foreground h-12 w-full rounded-none focus-visible:ring-inset md:rounded-b-xl"
              id={addId}
              onClick={add}
              type="button"
              variant="ghost"
            >
              <PlusIcon aria-hidden="true" />
              Add question
            </Button>
          )}
        </div>
      </FormCard>
      {drag.landsAfterBlock(block) ? (
        <LandingLine className="-bottom-3" />
      ) : null}
    </section>
  );
};
