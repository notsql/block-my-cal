import { teamNameSchema } from "@bmc/models/team";
import { FieldError } from "@bmc/ui/components/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { useAppForm } from "@/components/form/use-app-form";
import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import type { Team } from "../../../-components/people-types";
import { useRefreshPeople } from "../../../-components/use-refresh-people";

const COULD_NOT_ADD = "We couldn't add the team. Try again.";

export const AddTeamForm = ({
  eventId,
  onAdded,
}: {
  eventId: string;
  onAdded?: (team: Team) => void;
}) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshPeople();
  // Listed at once under a stand-in id; the refresh swaps in the real team.
  const createTeam = useMutation(
    orpc.team.create.mutationOptions({
      onMutate: async ({ name }) =>
        await editCache<Team[]>(
          queryClient,
          orpc.team.list.key({ input: { eventId } }),
          (teams) => [
            ...teams,
            { eventId, id: `pending_${crypto.randomUUID()}`, name },
          ]
        ),
      onError: (_error, _team, undo) => {
        undo?.();
      },
      onSettled: refresh,
    })
  );

  const form = useAppForm({
    defaultValues: { name: "" },
    validators: { onSubmit: teamNameSchema },
    onSubmit: async ({ value, formApi }) => {
      await createTeam
        .mutateAsync({ eventId, name: value.name.trim() })
        .then((created) => {
          formApi.reset();
          toast.success("Team added");
          onAdded?.(created);
        })
        .catch(() => undefined);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <div className="flex flex-col gap-2">
          <form.AppField name="name">
            {(field) => <field.TextField label="Team name" />}
          </form.AppField>
          {createTeam.isError ? (
            <FieldError>
              {errorMessage(createTeam.error, COULD_NOT_ADD)}
            </FieldError>
          ) : null}
        </div>
        <div className="flex justify-end">
          <form.SubmitButton label="Add team" pendingLabel="Adding…" />
        </div>
      </form.AppForm>
    </form>
  );
};
