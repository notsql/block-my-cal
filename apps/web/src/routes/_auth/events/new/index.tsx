import { createFileRoute } from "@tanstack/react-router";

import { PageBackdrop } from "@/components/page-backdrop";
import { SheetCard } from "@/components/sheet-card";

import { CreateEventForm } from "./-components/create-event-form";
import { NewEventHeader } from "./-components/new-event-header";

const NewEventPage = () => (
  <>
    <PageBackdrop />
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pt-6 pb-10 sm:px-8 md:pb-6">
      {/* Nothing is clipped, so the buttons can stick to the screen's bottom. */}
      <SheetCard className="flex-1 overflow-visible">
        <NewEventHeader />
        <CreateEventForm />
      </SheetCard>
    </main>
  </>
);

export const Route = createFileRoute("/_auth/events/new/")({
  head: () => ({ meta: [{ title: "Create an event · notcal" }] }),
  component: NewEventPage,
});
