import { Badge } from "@bmc/ui/components/badge";
import { useQuery } from "@tanstack/react-query";

import { ListFailed } from "@/components/list-failed";
import { ListLoading } from "@/components/list-loading";
import { SettingsList } from "@/components/settings-list";
import { SettingsRow } from "@/components/settings-row";
import { useFormat } from "@/components/use-format";
import { deviceName } from "@/lib/device-name";
import { localTimeZone } from "@/lib/local-time-zone";
import { zoneName } from "@/lib/zone-name";

import { DEVICES_KEY, liveDevices, loadSessions } from "./device-sessions";
import { SignOutOthers } from "./sign-out-others";

export const Devices = ({ sessionId }: { sessionId: string }) => {
  const { formatDateTime } = useFormat();
  const sessions = useQuery({
    queryKey: DEVICES_KEY,
    queryFn: loadSessions,
    meta: { showsOwnError: true },
  });

  const retry = () => {
    sessions.refetch();
  };

  if (sessions.isPending) {
    return <ListLoading />;
  }

  if (sessions.data === undefined) {
    return (
      <div className="flex flex-col items-start gap-4">
        <ListFailed
          message="We couldn't load your devices."
          onRetry={retry}
          retrying={sessions.isFetching}
        />
        <SignOutOthers />
      </div>
    );
  }

  if (sessions.data === null) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-muted-foreground text-sm">
          Sign in again to see your other devices.
        </p>
        <SignOutOthers />
      </div>
    );
  }

  const devices = liveDevices(sessions.data, sessionId, new Date());
  const hasOthers = devices.some(({ id }) => id !== sessionId);
  const timeZone = localTimeZone();

  return (
    <div className="flex flex-col gap-4">
      <SettingsList>
        {devices.map(({ id, updatedAt, userAgent }) => (
          <SettingsRow
            action={
              id === sessionId ? (
                <Badge variant="secondary">This device</Badge>
              ) : undefined
            }
            description={`Last active ${formatDateTime(updatedAt, timeZone)}`}
            key={id}
            title={deviceName(userAgent)}
          />
        ))}
      </SettingsList>
      <p className="text-muted-foreground text-sm">
        Times are in {zoneName(timeZone)}.
      </p>
      {hasOthers ? (
        <div>
          <SignOutOthers />
        </div>
      ) : null}
    </div>
  );
};
