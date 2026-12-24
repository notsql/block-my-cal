import { createFileRoute } from "@tanstack/react-router";

import { AccountSection } from "@/components/account-section";
import { UserAvatar } from "@/components/user-avatar";

import { DeleteAccount } from "./-components/delete-account";
import { EmailSection } from "./-components/email-section";
import { NameForm } from "./-components/name-form";

const AccountPage = () => {
  const { session } = Route.useRouteContext();
  const user = session.data?.user;

  // The layout has already sent anyone signed out to /login.
  if (user === undefined) {
    return null;
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-col gap-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Account
        </h1>
        <div className="-mx-5 divide-y border-y sm:-mx-8 md:mx-0">
          <AccountSection title="Picture">
            <div className="flex items-center gap-4">
              <UserAvatar size="lg" userId={user.id} />
              <p className="text-muted-foreground text-sm">
                Made for you from your account. It can't be changed.
              </p>
            </div>
          </AccountSection>
          <AccountSection title="Name">
            <NameForm name={user.name} />
          </AccountSection>
          <AccountSection title="Email">
            <EmailSection email={user.email} verified={user.emailVerified} />
          </AccountSection>
          <AccountSection title="Delete account">
            <DeleteAccount email={user.email} />
          </AccountSection>
        </div>
      </div>
    </main>
  );
};

export const Route = createFileRoute("/_auth/account/")({
  head: () => ({ meta: [{ title: "Account · notcal" }] }),
  component: AccountPage,
});
