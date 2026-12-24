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
import { cn } from "@bmc/ui/lib/utils";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  CalendarDaysIcon,
  LogOutIcon,
  SettingsIcon,
  UserRoundIcon,
} from "lucide-react";

import { useSignOut } from "@/components/use-sign-out";
import { UserAvatar } from "@/components/user-avatar";
import { authClient } from "@/lib/auth-client";

// `compact` leaves only the avatar on a phone, for a bar too tight for the name.
const UserMenu = ({ compact = false }: { compact?: boolean }) => {
  const navigate = useNavigate();
  const { data: session, isPending } = authClient.useSession();
  const signOut = useSignOut(() => {
    navigate({ to: "/" });
  });

  if (isPending || !session) {
    return <Skeleton className={cn("h-9 w-28", compact && "max-sm:w-9")} />;
  }

  const { user } = session;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            className={cn(
              "h-9 max-w-48 px-3 text-sm",
              compact && "max-sm:size-9 max-sm:px-0"
            )}
            variant="ghost"
          />
        }
      >
        <UserAvatar size="sm" userId={user.id} />
        <span className={cn("truncate", compact && "max-sm:sr-only")}>
          {user.name}
        </span>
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
