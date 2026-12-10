import { AuthFrame } from "@/components/auth-frame";
import { HomeLink } from "@/components/home-link";
import { MessageCard } from "@/components/message-card";

export const NotFoundPage = () => (
  <AuthFrame>
    <MessageCard
      description="Check the link you followed. If it came from an email, the newest one has the right link."
      title="Page not found"
    >
      <HomeLink />
    </MessageCard>
  </AuthFrame>
);
