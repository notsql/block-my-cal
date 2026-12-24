import { AuthProvider } from "@bmc/models/auth";
import { Badge } from "@bmc/ui/components/badge";
import { buttonVariants } from "@bmc/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";

import { ListFailed } from "./list-failed";
import { ListLoading } from "./list-loading";
import { SettingsList } from "./settings-list";
import { SettingsRow } from "./settings-row";

const PROVIDERS = [
  { id: AuthProvider.Google, name: "Google" },
  { id: AuthProvider.Microsoft, name: "Microsoft" },
];

const linkedProviders = async (): Promise<string[]> => {
  const { data, error } = await authAnswer(authClient.listAccounts());

  if (error !== null) {
    throw new Error(authErrorMessage(error));
  }

  return data.map(({ providerId }) => providerId);
};

export const SignInMethods = ({
  email,
  verified,
}: {
  email: string;
  verified: boolean;
}) => {
  const linked = useQuery({
    queryKey: ["sign-in-methods"],
    queryFn: linkedProviders,
    meta: { showsOwnError: true },
  });

  const retry = () => {
    linked.refetch();
  };

  if (linked.isPending) {
    return <ListLoading />;
  }

  if (linked.data === undefined) {
    return (
      <ListFailed
        message="We couldn't load your sign-in methods."
        onRetry={retry}
        retrying={linked.isFetching}
      />
    );
  }

  return (
    <SettingsList>
      {verified ? (
        <SettingsRow
          action={<Badge variant="secondary">On</Badge>}
          description={email}
          title="Emailed code"
        />
      ) : (
        <SettingsRow
          action={
            <Link
              className={buttonVariants({ size: "sm", variant: "outline" })}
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
        const isLinked = linked.data.includes(id);

        return (
          <SettingsRow
            action={
              <Badge variant={isLinked ? "secondary" : "outline"}>
                {isLinked ? "Linked" : "Not linked"}
              </Badge>
            }
            key={id}
            title={name}
          />
        );
      })}
    </SettingsList>
  );
};
