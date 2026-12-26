// The controls focus goes back to, found by ID because a moved row is drawn afresh.
export const editButtonId = (itemId: string): string => `edit-${itemId}`;
export const actionsButtonId = (itemId: string): string => `actions-${itemId}`;
export const addButtonId = (blockId: string): string => `add-to-${blockId}`;
export const ADD_SECTION_ID = "add-section";

// Only one editor is open at a time.
export const ITEM_FORM_ID = "item-form";
