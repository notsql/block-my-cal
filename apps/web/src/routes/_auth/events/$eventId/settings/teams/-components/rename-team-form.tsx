import { teamNameSchema } from "@bmc/models/team";
import { Button } from "@bmc/ui/components/button";
import { FieldError } from "@bmc/ui/components/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";

import { useAppForm } from "@/components/form/use-app-form";
import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Team } from "../../../-components/people-types";
import { useRefreshPeople } from "../../../-components/use-refresh-people";

const COULD_NOT_RENAME = "We couldn't rename the team. Try again.";

export const RenameTeamForm = ({
  onDone,
  team,
}: {
  onDone: () => void;
  team: Team;
}) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshPeople();
  const updateTeam = useMutation(
    orpc.team.update.mutationOptions({
      onMutate: async ({ name, teamId }) =>
        await editCache<Team[]>(
          queryClient,
          orpc.team.list.key({ input: { eventId: team.eventId } }),
          (teams) =>
            teams.map((found) =>
              found.id === teamId ? { ...found, name } : found
            )
        ),
      onSuccess: onDone,
      onError: (_error, _change, undo) => {
        undo?.();
      },
      onSettled: refresh,
    })
  );

  const form = useAppForm({
    defaultValues: { name: team.name },
    validators: { onSubmit: teamNameSchema },
    onSubmit: async ({ value }) => {
      await updateTeam
        .mutateAsync({
          eventId: team.eventId,
          teamId: team.id,
          name: value.name.trim(),
        })
        .catch(() => undefined);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form
      className="flex w-full flex-col gap-2"
      noValidate
      onSubmit={handleSubmit}
    >
      <form.AppForm>
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              action={
                <>
                  <Button onClick={onDone} type="button" variant="ghost">
                    Cancel
                  </Button>
                  <form.SubmitButton label="Save" pendingLabel="Saving…" />
                </>
              }
              label="Team name"
            />
          )}
        </form.AppField>
        {updateTeam.isError ? (
          <FieldError>
            {errorMessage(updateTeam.error, COULD_NOT_RENAME)}
          </FieldError>
        ) : null}
      </form.AppForm>
    </form>
  );
};
