import type { FormItemView } from "@bmc/models/form-item";

import { formSections } from "@/components/booking/form-answers";

const DETAILS_ID = "details";

// The guest's details, or one section, with the questions in it.
export interface FormBlock {
  heading: string;
  id: string;
  // What a question added at the end of the block goes after; null for the very start.
  lastId: string | null;
  questions: FormItemView[];
  // Null for the details, which are always there.
  section: FormItemView | null;
}

export const formBlocks = (items: FormItemView[]): FormBlock[] => {
  const { details, sections } = formSections(items);

  return [
    {
      id: DETAILS_ID,
      heading: "Your details",
      lastId: details.at(-1)?.id ?? null,
      questions: details,
      section: null,
    },
    ...sections.map(({ questions, section }) => ({
      id: section.id,
      heading: section.label,
      lastId: questions.at(-1)?.id ?? section.id,
      questions,
      section,
    })),
  ];
};

// The block an item is in; a section is in its own.
export const blockOf = (
  blocks: FormBlock[],
  itemId: string
): FormBlock | undefined =>
  blocks.find(
    ({ id, questions }) =>
      id === itemId || questions.some((question) => question.id === itemId)
  );

// Where an item is, for screen readers, once it has moved there.
export const movedMessage = (items: FormItemView[], itemId: string): string => {
  const blocks = formBlocks(items);
  const block = blockOf(blocks, itemId);

  if (block === undefined) {
    return "";
  }

  if (block.section?.id === itemId) {
    // The details come first and are not a section, so the index is the position.
    return `${block.heading} moved to position ${blocks.indexOf(block)} of ${blocks.length - 1}`;
  }

  const index = block.questions.findIndex(({ id }) => id === itemId);

  return `${block.questions[index]?.label} moved to position ${index + 1} of ${block.questions.length} in ${block.heading}`;
};
