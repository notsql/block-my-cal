import { formatTime } from "@/lib/format";

import { HOUR, START } from "./role-sketch-grid";
import { SketchBlock } from "./sketch-block";

export const GuestSketch = () => (
  <>
    <SketchBlock
      className="border-border bg-background text-muted-foreground border"
      row={0}
    >
      {formatTime(START)}
    </SketchBlock>
    <SketchBlock className="bg-primary text-primary-foreground" row={1}>
      {formatTime(START + HOUR)}
      <span className="text-primary-foreground/70">Picked</span>
    </SketchBlock>
    <SketchBlock className="bg-primary text-primary-foreground" row={2}>
      {formatTime(START + 2 * HOUR)}
      <span className="text-primary-foreground/70">Picked</span>
    </SketchBlock>
  </>
);
