import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  CalendarDaysIcon,
  LogOutIcon,
  SettingsIcon,
  UserRoundIcon,
} from "lucide-react";
import { toast } from "sonner";

import { UserAvatar } from "@/components/user-avatar";
import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { forgetAccount } from "@/lib/session";

const UserMenu = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session, isPending } = authClient.useSession();

  if (isPending || !session) {
    return <Skeleton className="h-9 w-28" />;
  }

  const { user } = session;

  const signOut = async () => {
    const { error } = await authAnswer(authClient.signOut());

    if (error !== null) {
      toast.error(authErrorMessage(error));
      return;
    }

    forgetAccount(queryClient);
    navigate({ to: "/" });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button className="h-9 max-w-48 px-3 text-sm" variant="ghost" />
        }
      >
        <UserAvatar size="sm" userId={user.id} />
        <span className="truncate">{user.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-2 font-normal">
            <UserAvatar userId={user.id} />
            <div className="min-w-0">
              <p className="text-foreground truncate text-sm font-medium">
                {user.name}
              </p>
              <p className="truncate">{user.email}</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link to="/events" />}>
            <CalendarDaysIcon aria-hidden="true" />
            My events
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link to="/account" />}>
            <UserRoundIcon aria-hidden="true" />
            Account
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link to="/settings" />}>
            <SettingsIcon aria-hidden="true" />
            Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={signOut}>
            <LogOutIcon aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default UserMenu;
