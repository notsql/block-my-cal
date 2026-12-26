import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { ListFailed } from "@/components/list-failed";
import { ListLoading } from "@/components/list-loading";
import { SettingsList } from "@/components/settings-list";
import { SettingsRow } from "@/components/settings-row";
import { SignInAgain } from "@/components/sign-in-again";
import { orpc } from "@/utils/orpc";

import { LoginRow } from "./login-row";
import { PROVIDERS } from "./providers";

export const SignInMethods = ({
  email,
  verified,
}: {
  email: string;
  verified: boolean;
}) => {
  const linked = useQuery({
    ...orpc.account.logins.queryOptions(),
    // Verifying the email or connecting an event elsewhere changes the answer.
    staleTime: 0,
    meta: { showsOwnError: true },
  });

  const retry = () => {
    linked.refetch();
  };

  if (linked.data === undefined) {
    return linked.isError ? (
      <ListFailed
        message="We couldn't load your sign-in methods."
        onRetry={retry}
        retrying={linked.isFetching}
      />
    ) : (
      <ListLoading />
    );
  }

  const { logins, recentSignIn } = linked.data;
  const mustSignIn = !recentSignIn && logins.some(({ canUnlink }) => canUnlink);

  return (
    <div className="flex flex-col gap-4">
      <SettingsList plain>
        {verified ? (
          <SettingsRow
            action={<span className="text-muted-foreground">On</span>}
            description={email}
            title="Emailed code"
          />
        ) : (
          <SettingsRow
            action={
              <Link
                className={cn(
                  buttonVariants({ size: "sm", variant: "outline" })
                )}
                to="/account"
              >
                Verify email
              </Link>
            }
            description="Verify your email first"
            title="Emailed code"
          />
        )}
        {PROVIDERS.map(({ id, name }) => {
          const held = logins.filter(({ provider }) => provider === id);

          if (held.length === 0) {
            return (
              <SettingsRow
                action={
                  <span className="text-muted-foreground">Not linked</span>
                }
                key={id}
                title={name}
              />
            );
          }

          return held.map((login) => (
            <LoginRow
              key={login.id}
              login={login}
              providerName={name}
              recentSignIn={recentSignIn}
            />
          ));
        })}
      </SettingsList>
      {mustSignIn ? <SignInAgain page="/settings" /> : null}
    </div>
  );
};
