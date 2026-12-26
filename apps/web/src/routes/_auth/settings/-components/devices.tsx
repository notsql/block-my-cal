import { Badge } from "@bmc/ui/components/badge";
import { Button } from "@bmc/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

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

const SHORT_LIST_LENGTH = 3;

export const Devices = ({ sessionId }: { sessionId: string }) => {
  const { formatDateTime } = useFormat();
  const [showingAll, setShowingAll] = useState(false);
  const sessions = useQuery({
    queryKey: DEVICES_KEY,
    queryFn: loadSessions,
    meta: { showsOwnError: true },
  });

  const retry = () => {
    sessions.refetch();
  };
  const toggleShowingAll = () => {
    setShowingAll(!showingAll);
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
  const shown = showingAll ? devices : devices.slice(0, SHORT_LIST_LENGTH);
  const hasMore = devices.length > SHORT_LIST_LENGTH;
  const hasOthers = devices.some(({ id }) => id !== sessionId);
  const timeZone = localTimeZone();

  return (
    <div className="flex flex-col gap-4">
      <SettingsList plain>
        {shown.map(({ id, updatedAt, userAgent }) => (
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          Times are in {zoneName(timeZone)}.
        </p>
        {hasOthers ? (
          <div className="flex flex-wrap gap-2">
            <SignOutOthers />
            {hasMore ? (
              <Button onClick={toggleShowingAll} variant="ghost">
                {showingAll
                  ? "Show fewer"
                  : `Show all ${devices.length} devices`}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};
