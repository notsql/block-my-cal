import { Badge } from "@bmc/ui/components/badge";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { recheckSession } from "@/lib/session";

import { VerifyEmail } from "./verify-email";

export const EmailSection = ({
  email,
  verified,
}: {
  email: string;
  verified: boolean;
}) => {
  const queryClient = useQueryClient();
  // The prop only changes when the session is next checked.
  const [justVerified, setJustVerified] = useState(false);
  const isVerified = verified || justVerified;

  const handleVerified = () => {
    recheckSession(queryClient);
    setJustVerified(true);
    toast.success("Email verified");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="break-all">{email}</span>
        <Badge variant={isVerified ? "secondary" : "outline"}>
          {isVerified ? "Verified" : "Not verified"}
        </Badge>
      </div>
      {isVerified ? null : (
        <VerifyEmail email={email} onVerified={handleVerified} />
      )}
    </div>
  );
};
