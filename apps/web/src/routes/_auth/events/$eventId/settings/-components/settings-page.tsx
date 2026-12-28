import type { EventDetail } from "../../-components/event-detail";
import { SettingsBack } from "./settings-back";
import { SettingsForm } from "./settings-form";
import type { SettingsFormPage } from "./settings-form-pages";
import { PAGE_INTROS } from "./settings-form-pages";

export const SettingsPage = ({
  event,
  page,
}: {
  event: EventDetail;
  page: SettingsFormPage;
}) => {
  const { description, title } = PAGE_INTROS[page];

  return (
    <div className="flex flex-col gap-4">
      <SettingsBack eventId={event.id} />
      <div className="mb-4 flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      <SettingsForm event={event} page={page} />
    </div>
  );
};
