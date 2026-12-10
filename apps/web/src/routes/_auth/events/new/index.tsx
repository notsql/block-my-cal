import { createFileRoute } from "@tanstack/react-router";

import { CreateEventForm } from "./-components/create-event-form";
import { NewEventHeader } from "./-components/new-event-header";

const NewEventPage = () => (
  <main className="mx-auto w-full max-w-2xl px-5 pt-6 sm:px-8 sm:pt-10">
    <NewEventHeader />
    <CreateEventForm />
  </main>
);

export const Route = createFileRoute("/_auth/events/new/")({
  head: () => ({ meta: [{ title: "Create an event · Block My Cal" }] }),
  component: NewEventPage,
});
