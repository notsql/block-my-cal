import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { ListPlusIcon } from "lucide-react";

import { useListMotion } from "@/components/use-list-motion";

import { addButtonId } from "./element-ids";
import type { FormBlock } from "./form-blocks";
import { ItemForm } from "./item-form";
import { QuestionRow } from "./question-row";
import type { Builder } from "./use-form-builder";

// A block's questions, ending with a way to add another. They end its card.
export const BlockQuestions = ({
  block,
  builder,
}: {
  block: FormBlock;
  builder: Builder;
}) => {
  const { heading, id, lastId, questions } = block;
  const list = useListMotion<HTMLUListElement>(questions);
  const addId = addButtonId(id);

  const add = () => {
    builder.open(addId);
  };

  return (
    <>
      <ul className="empty:hidden" ref={list}>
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
          builder.openEditor === addId && "bg-muted/50 px-5 py-4 sm:px-8"
        )}
        {...builder.drag.placeProps(lastId)}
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
            <ListPlusIcon aria-hidden="true" />
            Add question
          </Button>
        )}
      </div>
    </>
  );
};
