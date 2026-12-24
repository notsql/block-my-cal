import type { LoginView } from "@bmc/models/account";

import { SettingsRow } from "@/components/settings-row";

import { UnlinkLogin } from "./unlink-login";

export const LoginRow = ({
  login,
  providerName,
  recentSignIn,
}: {
  login: LoginView;
  providerName: string;
  recentSignIn: boolean;
}) => {
  const description = login.email ?? undefined;

  if (!login.canUnlink) {
    return (
      <SettingsRow
        action={
          <p className="text-muted-foreground max-w-40 text-right text-sm">
            Verify your email before unlinking this
          </p>
        }
        description={description}
        title={providerName}
      />
    );
  }

  return (
    <SettingsRow
      action={
        recentSignIn ? (
          <UnlinkLogin login={login} providerName={providerName} />
        ) : undefined
      }
      description={description}
      title={providerName}
    />
  );
};
