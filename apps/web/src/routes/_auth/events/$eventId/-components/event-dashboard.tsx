import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";

import type { EventDashboardData } from "./event-detail";
import {
  attentionMessage,
  GUEST_STATUS_LABELS,
  meetingCountLabel,
} from "./guest-status-labels";

// Where guests stand, how busy each host is, and what needs fixing.
export const EventDashboard = ({
  dashboard,
}: {
  dashboard: EventDashboardData;
}) => {
  const attention = dashboard.meetingsNeedingAttention.length;
  const AttentionIcon = attention === 0 ? CircleCheckIcon : CircleAlertIcon;

  return (
    <div className="flex flex-col gap-8">
      <Alert>
        <AttentionIcon aria-hidden="true" />
        <AlertDescription>{attentionMessage(attention)}</AlertDescription>
      </Alert>

      <section aria-labelledby="guests-heading" className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold" id="guests-heading">
          Guests
        </h2>
        <dl className="bg-border grid grid-cols-2 gap-px overflow-hidden rounded-xl border sm:grid-cols-4">
          {GUEST_STATUS_LABELS.map(([status, label]) => (
            <div
              className="bg-background flex flex-col gap-1 p-4 last:col-span-2"
              key={status}
            >
              <dt className="text-muted-foreground text-sm">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {dashboard.guestCounts[status]}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="hosts-heading" className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold" id="hosts-heading">
          Hosts
        </h2>
        {dashboard.hostLoads.length === 0 ? (
          <p className="text-muted-foreground text-sm">No hosts yet.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {dashboard.hostLoads.map((host) => (
              <li
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                key={host.memberId}
              >
                <span className="truncate">{host.email}</span>
                <span className="text-muted-foreground tabular-nums">
                  {meetingCountLabel(host.meetingCount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
