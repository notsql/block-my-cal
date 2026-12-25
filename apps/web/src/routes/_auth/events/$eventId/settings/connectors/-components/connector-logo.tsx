import type { ConnectorKind } from "@bmc/models/connector";

import { ConnectorTile } from "./connector-tile";

export const ConnectorLogo = ({ kind }: { kind: ConnectorKind }) => (
  <ConnectorTile>
    <img
      alt=""
      className="size-5 object-contain"
      height={20}
      src={`/connectors/${kind}.svg`}
      width={20}
    />
  </ConnectorTile>
);
