import type { ConnectorKind } from "@bmc/models/connector";
import { connectors } from "@bmc/models/connector";

import { PROVIDER_NAMES } from "./connect-label";

export interface ConnectorCopy {
  // What it does for the event once connected.
  connected: string;
  // Said instead of "Connected to <account>. <connected>" when the account's address is unknown.
  connectedUnnamed?: string;
  // Follows "Microsoft stopped accepting <account>, so".
  consequence: string;
  notConnected: string;
}

export interface Linked {
  accountEmail: string | null;
  brokenAt: Date | null;
}

// Names the account, since another organiser may have linked theirs.
export const describeLinked = (
  linked: Linked | undefined,
  copy: ConnectorCopy,
  kind: ConnectorKind
): string => {
  if (linked === undefined) {
    return copy.notConnected;
  }

  const providerName = PROVIDER_NAMES[connectors[kind].provider];
  const account = linked.accountEmail ?? `the linked ${providerName} account`;

  if (linked.brokenAt !== null) {
    return `${providerName} stopped accepting ${account}, so ${copy.consequence} Reconnect to bring them up to date.`;
  }

  if (linked.accountEmail === null && copy.connectedUnnamed !== undefined) {
    return copy.connectedUnnamed;
  }

  return `Connected to ${account}. ${copy.connected}`;
};
