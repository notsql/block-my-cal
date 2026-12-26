import { createFileRoute } from "@tanstack/react-router";

import { AccountSection } from "@/components/account-section";
import { preferencesOf } from "@/lib/preferences";

import { Devices } from "./-components/devices";
import { PreferencesForm } from "./-components/preferences-form";
import { SignInMethods } from "./-components/sign-in-methods";

const SettingsPage = () => {
  const { session } = Route.useRouteContext();

  // The layout has already sent anyone signed out to /login.
  if (!session.data) {
    return null;
  }

  const { session: device, user } = session.data;

  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-col gap-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Settings
        </h1>
        <div className="-mx-5 divide-y border-y sm:-mx-8 md:mx-0">
          <AccountSection title="Preferences" wide>
            <PreferencesForm preferences={preferencesOf(user)} />
          </AccountSection>
          <AccountSection title="Sign-in methods" wide>
            <SignInMethods email={user.email} verified={user.emailVerified} />
          </AccountSection>
          <AccountSection title="Devices" wide>
            <Devices sessionId={device.id} />
          </AccountSection>
        </div>
      </div>
    </main>
  );
};

export const Route = createFileRoute("/_auth/settings/")({
  head: () => ({ meta: [{ title: "Settings · notcal" }] }),
  component: SettingsPage,
});
