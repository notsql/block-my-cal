import { Card, CardContent, CardHeader } from "@bmc/ui/components/card";
import { Skeleton } from "@bmc/ui/components/skeleton";

import { AuthFrame } from "@/components/auth-frame";

// The outline of a sign-in or invitation card, in the same place as the card itself.
export const AuthLoading = () => (
  <AuthFrame>
    <Card
      aria-busy="true"
      aria-label="Loading page"
      className="w-full max-w-sm gap-6 py-8"
      role="status"
    >
      <CardHeader className="gap-2 px-6 sm:px-8">
        <Skeleton className="h-8 w-3/5" />
        <Skeleton className="h-5 w-4/5" />
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-6 sm:px-8">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </CardContent>
    </Card>
  </AuthFrame>
);
