import { createFileRoute } from "@tanstack/react-router";

import { ImportLink } from "./-components/import-link";

const ImportPage = () => {
  const { eventId } = Route.useParams();

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-lg font-semibold">Import questions</h2>
      <ImportLink eventId={eventId} />
    </div>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/form/import/")({
  ssr: false,
  component: ImportPage,
});
