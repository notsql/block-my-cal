import type { Extensions } from "@tiptap/core";
import { Extension } from "@tiptap/core";
import { Placeholder } from "@tiptap/extension-placeholder";
import type { EditorState } from "@tiptap/pm/state";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { StarterKit } from "@tiptap/starter-kit";

import {
  BULLETED_LIST_CLASS,
  LINK_CLASS,
  LIST_ITEM_CLASS,
  NUMBERED_LIST_CLASS,
} from "@/components/booking/message-classes";
import { isWebLink } from "@/components/booking/message-markdown";
import { messageParts } from "@/components/booking/message-parts";

// Bare addresses, which guests get as links.
const showAddresses = ({ doc }: EditorState): DecorationSet => {
  const addresses: Decoration[] = [];

  doc.descendants((node, pos) => {
    if (!node.isText || node.marks.some(({ type }) => type.name === "link")) {
      return;
    }

    for (const { isLink, start, text } of messageParts(node.text ?? "")) {
      if (isLink) {
        const from = pos + start;
        addresses.push(
          Decoration.inline(from, from + text.length, { class: LINK_CLASS })
        );
      }
    }
  });

  return DecorationSet.create(doc, addresses);
};

const Addresses = Extension.create({
  name: "addresses",
  addProseMirrorPlugins: () => [
    new Plugin({ props: { decorations: showAddresses } }),
  ],
});

const withClass = (name: string) => ({ HTMLAttributes: { class: name } });

// Only what FormMessage can show.
export const richTextExtensions = (placeholder = ""): Extensions => [
  StarterKit.configure({
    blockquote: false,
    bulletList: withClass(BULLETED_LIST_CLASS),
    code: false,
    codeBlock: false,
    heading: false,
    horizontalRule: false,
    link: {
      // With a target of its own, the dialog does not ask for one.
      HTMLAttributes: { class: LINK_CLASS, target: "_blank" },
      autolink: false,
      isAllowedUri: isWebLink,
      linkOnPaste: false,
      openOnClick: false,
    },
    listItem: withClass(LIST_ITEM_CLASS),
    orderedList: withClass(NUMBERED_LIST_CLASS),
    strike: false,
    trailingNode: false,
    underline: false,
  }),
  Placeholder.configure({ placeholder }),
  Addresses,
];
