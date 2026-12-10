import { formatTime } from "@/lib/format";

import { HOUR, START } from "./role-sketch-grid";
import { SketchBlock } from "./sketch-block";

export const OrganiserSketch = () => (
  <>
    <SketchBlock
      className="border-foreground/40 bg-background border border-dashed"
      row={0}
    >
      {formatTime(START)}
      <span className="text-muted-foreground">Draft</span>
    </SketchBlock>
    <SketchBlock className="bg-primary text-primary-foreground" row={1}>
      {formatTime(START + HOUR)}
      <span className="text-primary-foreground/70">Sent</span>
    </SketchBlock>
  </>
);
