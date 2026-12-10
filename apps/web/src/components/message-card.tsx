import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@bmc/ui/components/card";
import type { ReactNode } from "react";

// One message and its next steps, for the framed public pages.
export const MessageCard = ({
  children,
  description,
  title,
}: {
  children?: ReactNode;
  description: ReactNode;
  title: string;
}) => (
  <Card className="w-full max-w-sm gap-6 py-8">
    <CardHeader className="gap-2 px-6 sm:px-8">
      <CardTitle>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">
          {title}
        </h1>
      </CardTitle>
      <CardDescription className="text-sm text-pretty">
        {description}
      </CardDescription>
    </CardHeader>
    {children === undefined ? null : (
      <CardContent className="flex flex-col gap-3 px-6 sm:px-8">
        {children}
      </CardContent>
    )}
  </Card>
);
