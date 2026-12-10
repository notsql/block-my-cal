import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";

export const HomeLink = ({
  variant = "default",
}: {
  variant?: "default" | "ghost";
}) => (
  <Link className={cn(buttonVariants({ variant }), "w-full")} to="/">
    Go to the home page
  </Link>
);
