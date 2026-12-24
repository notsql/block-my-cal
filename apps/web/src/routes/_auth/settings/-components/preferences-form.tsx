import type { Preferences } from "@bmc/models/user";
import { FieldDescription, FieldGroup } from "@bmc/ui/components/field";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { FormAlert } from "@/components/form/form-alert";
import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { recheckSession } from "@/lib/session";

import { DATE_OPTIONS, TIME_OPTIONS, WEEK_OPTIONS } from "./preference-options";
import { PreferenceSelect } from "./preference-select";

export const PreferencesForm = ({
  preferences,
}: {
  preferences: Preferences;
}) => {
  const queryClient = useQueryClient();
  const router = useRouter();
  // The prop only changes once the session has been checked again.
  const [saved, setSaved] = useState(preferences);
  const [saving, setSaving] = useState<Partial<Preferences> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = { ...saved, ...saving };
  const isSaving = saving !== null;

  const save = async (change: Partial<Preferences>) => {
    setError(null);
    setSaving(change);

    const { error: failure } = await authAnswer(authClient.updateUser(change));

    if (failure !== null) {
      setSaving(null);
      setError(authErrorMessage(failure));
      return;
    }

    setSaved({ ...saved, ...change });
    toast.success("Preferences saved");
    // The signed-in layout reads the session again, and every screen under it follows.
    recheckSession(queryClient);
    await router.invalidate();
    setSaving(null);
  };
  const saveDateFormat = (dateFormat: Preferences["dateFormat"]) => {
    save({ dateFormat });
  };
  const saveTimeFormat = (timeFormat: Preferences["timeFormat"]) => {
    save({ timeFormat });
  };
  const saveWeekStart = (weekStart: Preferences["weekStart"]) => {
    save({ weekStart });
  };

  return (
    <FieldGroup className="gap-5">
      <PreferenceSelect
        disabled={isSaving}
        label="Date format"
        onChange={saveDateFormat}
        options={DATE_OPTIONS}
        value={shown.dateFormat}
      />
      <PreferenceSelect
        disabled={isSaving}
        label="Time format"
        onChange={saveTimeFormat}
        options={TIME_OPTIONS}
        value={shown.timeFormat}
      />
      <PreferenceSelect
        disabled={isSaving}
        label="Week starts on"
        onChange={saveWeekStart}
        options={WEEK_OPTIONS}
        value={shown.weekStart}
      />
      <FormAlert message={error} />
      <FieldDescription>
        Used on your own screens. Guests and emails always see 31/12/2027 and
        18:30.
      </FieldDescription>
    </FieldGroup>
  );
};
