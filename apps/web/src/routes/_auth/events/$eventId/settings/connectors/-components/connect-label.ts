import { AuthProvider } from "@bmc/models/auth";
import type { ConnectorKind } from "@bmc/models/connector";
import { connectors } from "@bmc/models/connector";

export const PROVIDER_NAMES = {
  [AuthProvider.Google]: "Google",
  [AuthProvider.Microsoft]: "Microsoft",
} as const satisfies Record<AuthProvider, string>;

export interface ConnectStatus {
  broken: boolean;
  kind: ConnectorKind;
  // The provider's page is on its way.
  opening: boolean;
}

// The text is what is seen; the name is what a screen reader says, away from the row's title.
export const connectLabel = ({
  broken,
  kind,
  opening,
}: ConnectStatus): { name: string; text: string } => {
  const { provider, title } = connectors[kind];

  if (opening) {
    const text = `Opening ${PROVIDER_NAMES[provider]}…`;
    return { name: text, text };
  }

  if (broken) {
    return { name: "Reconnect", text: "Reconnect" };
  }

  return { name: `Connect ${title}`, text: "Connect" };
};
