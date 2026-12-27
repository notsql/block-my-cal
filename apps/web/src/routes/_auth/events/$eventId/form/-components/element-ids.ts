import type { EventFact } from "@/components/booking/event-fact";

// The controls focus goes back to, found by ID because a moved row is drawn afresh.
export const editButtonId = (itemId: string): string => `edit-${itemId}`;
export const actionsButtonId = (itemId: string): string => `actions-${itemId}`;
export const addButtonId = (blockId: string): string => `add-to-${blockId}`;
export const ADD_SECTION_ID = "add-section";
export const factButtonId = (fact: EventFact): string => `edit-${fact}`;
export const EVENT_NAME_ID = "edit-event-name";
// Whether it adds a message or edits the one there.
export const MESSAGE_ID = "form-message";

// Only one editor is open at a time.
export const ITEM_FORM_ID = "item-form";

// A field for an option in the open editor, by its place from 0.
export const optionInputId = (index: number): string => `form-option-${index}`;
