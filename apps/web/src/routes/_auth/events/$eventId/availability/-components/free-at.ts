import type { ComparisonPerson } from "./comparison-person";

// What a cell tells the tooltip.
export interface FreeAt {
  people: ComparisonPerson[];
  // "Sat 09/01, 09:00 to 09:30".
  time: string;
}
