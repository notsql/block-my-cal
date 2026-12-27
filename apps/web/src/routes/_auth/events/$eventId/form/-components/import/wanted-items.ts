import type { FormItem } from "@bmc/models/form-item";

import type { FormSection } from "@/components/booking/form-answers";

// What is imported, in the form's order. A heading goes with any of its questions, so that
// none falls into another section; one without questions has its own tick.
export const wantedItems = <Item extends FormItem>(
  { details, sections }: { details: Item[]; sections: FormSection<Item>[] },
  isTicked: (item: Item) => boolean
): Item[] => [
  ...details.filter(isTicked),
  ...sections.flatMap(({ questions, section }) => {
    const wanted = questions.filter(isTicked);
    const isWanted =
      questions.length === 0 ? isTicked(section) : wanted.length > 0;

    return isWanted ? [section, ...wanted] : [];
  }),
];
