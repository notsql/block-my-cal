import type { EventDetail } from "../../-components/event-detail";
import { SettingsCard } from "./settings-card";
import { SettingsForm } from "./settings-form";
import type { SettingsFormPage } from "./settings-form-pages";
import { PAGE_INTROS } from "./settings-form-pages";
import { SettingsHeader } from "./settings-header";

export const SettingsPage = ({
  event,
  page,
}: {
  event: EventDetail;
  page: SettingsFormPage;
}) => {
  const { description, title } = PAGE_INTROS[page];

  return (
    <SettingsCard>
      <SettingsHeader
        description={description}
        eventId={event.id}
        title={title}
      />
      <SettingsForm event={event} page={page} />
    </SettingsCard>
  );
};
