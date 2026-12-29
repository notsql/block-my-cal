import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";

import { loadRichText } from "@/components/form/load-rich-text";
import { ListFailed } from "@/components/list-failed";
import { errorMessage } from "@/lib/error-message";
import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { FormBuilder } from "./-components/form-builder";
import { FormLoading } from "./-components/form-loading";
import { ImportDialog } from "./-components/import/import-dialog";
import { ImportSource } from "./-components/import/import-source";
import { importContentCode } from "./-components/import/load-import-content";

// Everyone running the event can edit its form, hosts included.
const FormPage = () => {
  const { eventId } = Route.useParams();
  const { import: source } = Route.useSearch();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const form = useQuery({
    ...orpc.form.get.queryOptions({ input: { eventId } }),
    meta: { showsOwnError: true },
  });

  // Normally there before anyone opens an editor or the import dialog.
  useEffect(() => {
    loadRichText();
    importContentCode.load();
  }, []);

  const retry = () => {
    form.refetch();
  };

  if (form.data === undefined && form.isError) {
    return (
      <ListFailed
        message={errorMessage(form.error, "We couldn't load the form.")}
        onRetry={retry}
        retrying={form.isFetching}
      />
    );
  }

  if (event.data === undefined || form.data === undefined) {
    return <FormLoading />;
  }

  return (
    <>
      <FormBuilder event={event.data} items={form.data} />
      {source === undefined ? null : (
        <ImportDialog eventId={eventId} source={source} />
      )}
    </>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/form/")({
  // Where questions are being imported from, in a dialog over the form.
  validateSearch: z.object({
    import: z.enum(ImportSource).optional().catch(undefined),
  }),
  loader: (visit) => {
    const { eventId } = visit.params;

    loadEarly(visit, orpc.form.get.queryOptions({ input: { eventId } }));
  },
  pendingComponent: FormLoading,
  component: FormPage,
});
