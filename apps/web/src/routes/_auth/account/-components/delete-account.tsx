import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { ListFailed } from "@/components/list-failed";
import { ListLoading } from "@/components/list-loading";
import { SettingsList } from "@/components/settings-list";
import { SettingsRow } from "@/components/settings-row";
import { SignInAgain } from "@/components/sign-in-again";
import { orpc } from "@/utils/orpc";

import { DeleteAccountDialog } from "./delete-account-dialog";

export const DeleteAccount = ({ email }: { email: string }) => {
  const deletion = useQuery({
    ...orpc.account.deletion.queryOptions(),
    // Handing over or deleting an event elsewhere changes the answer.
    staleTime: 0,
    meta: { showsOwnError: true },
  });

  const retry = () => {
    deletion.refetch();
  };

  if (deletion.data === undefined) {
    return deletion.isError ? (
      <ListFailed
        message="We couldn't check your events."
        onRetry={retry}
        retrying={deletion.isFetching}
      />
    ) : (
      <ListLoading />
    );
  }

  const { leaves, recentSignIn, soleOrganiserOf } = deletion.data;

  if (soleOrganiserOf.length > 0) {
    return (
      <div className="text-muted-foreground flex flex-col gap-4 text-sm text-pretty">
        <p>
          You're the only organiser of these events. Make someone else an
          organiser, or delete them, first.
        </p>
        <SettingsList>
          {soleOrganiserOf.map(({ id, name }) => (
            <SettingsRow
              key={id}
              title={
                <Link
                  className="text-foreground underline underline-offset-4"
                  params={{ eventId: id }}
                  to="/events/$eventId"
                >
                  {name}
                </Link>
              }
            />
          ))}
        </SettingsList>
        <p>
          Deleting an event tells everyone with a meeting still to come that it
          is cancelled.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-muted-foreground text-sm text-pretty">
        Deletes your account, sign-ins and settings straight away. This can't be
        undone.
      </p>
      {leaves.length === 0 ? null : (
        <div className="flex flex-col gap-4 self-stretch">
          <p className="text-muted-foreground text-sm text-pretty">
            You'll be taken off these events, and your upcoming meetings passed
            to other hosts where possible:
          </p>
          <SettingsList>
            {leaves.map(({ id, name }) => (
              <SettingsRow key={id} title={name} />
            ))}
          </SettingsList>
        </div>
      )}
      {recentSignIn ? (
        <DeleteAccountDialog email={email} />
      ) : (
        <SignInAgain page="/account" />
      )}
    </div>
  );
};
