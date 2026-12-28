import type { FormItemView } from "@bmc/models/form-item";
import { Button, buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { BetweenHorizontalStartIcon, FileInputIcon } from "lucide-react";

import type { EventDetail } from "../../-components/event-detail";
import { SheetCard } from "../../-components/sheet-card";
import { ADD_SECTION_ID } from "./element-ids";
import { FirstStepCard } from "./first-step-card";
import { FormBlockCard } from "./form-block-card";
import { ImportSource } from "./import/import-source";
import { ItemForm } from "./item-form";
import { ThankYouCard } from "./thank-you-card";
import { TimesCard } from "./times-card";
import { useFormBuilder } from "./use-form-builder";

// The event's form, a card for each block, edited in place.
export const FormBuilder = ({
  event,
  items,
}: {
  event: EventDetail;
  items: FormItemView[];
}) => {
  const builder = useFormBuilder(event, items);

  const addSection = () => {
    builder.open(ADD_SECTION_ID);
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      {/* The tab already names the page for those who can see it. */}
      <h2 className="sr-only">Form</h2>

      <div className="flex flex-col gap-6" {...builder.drag.formProps}>
        {builder.blocks.map((block) =>
          block.section === null ? (
            <FirstStepCard
              block={block}
              builder={builder}
              event={event}
              key={block.id}
            />
          ) : (
            <FormBlockCard
              block={block}
              builder={builder}
              key={block.id}
              section={block.section}
            />
          )
        )}
      </div>

      {builder.openEditor === ADD_SECTION_ID ? (
        <SheetCard>
          <div className="px-5 py-4 sm:px-8">
            <ItemForm builder={builder} isSection openerId={ADD_SECTION_ID} />
          </div>
        </SheetCard>
      ) : (
        // A block like the others on a phone, and bare on a wider screen.
        <div className="max-md:bg-card flex flex-col gap-2 max-md:-mx-5 max-md:border-y max-md:px-5 max-md:py-4 sm:max-md:-mx-8 sm:max-md:px-8">
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              className="max-md:h-11"
              id={ADD_SECTION_ID}
              onClick={addSection}
              type="button"
              variant="ghost"
            >
              <BetweenHorizontalStartIcon aria-hidden="true" />
              Add section
            </Button>
            <Link
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "max-md:h-11"
              )}
              params={{ eventId: event.id }}
              resetScroll={false}
              search={{ import: ImportSource.Link }}
              to="/events/$eventId/form"
            >
              <FileInputIcon aria-hidden="true" />
              Import questions
            </Link>
          </div>
          <p className="text-muted-foreground text-center text-sm">
            Guests see each section as a new step.
          </p>
        </div>
      )}

      <TimesCard event={event} />
      <ThankYouCard builder={builder} event={event} />

      {/* Always on the page, so screen readers announce the text when it arrives. */}
      <p className="sr-only" role="status">
        {builder.news}
      </p>
    </div>
  );
};
