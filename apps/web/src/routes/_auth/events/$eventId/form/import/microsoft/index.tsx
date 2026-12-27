import { createFileRoute } from "@tanstack/react-router";

import { ImportMicrosoft } from "./-components/import-microsoft";

const ImportMicrosoftPage = () => {
  const { eventId } = Route.useParams();

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-lg font-semibold">Import questions</h2>
      <ImportMicrosoft eventId={eventId} />
    </div>
  );
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/form/import/microsoft/"
)({
  ssr: false,
  component: ImportMicrosoftPage,
});
