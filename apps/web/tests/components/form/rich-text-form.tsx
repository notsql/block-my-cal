import { act, render, screen } from "@testing-library/react";
import type { ReactNode, SubmitEvent } from "react";
import { vi } from "vitest";

import { useAppForm } from "@/components/form/use-app-form";

import { waitForLoadedCode } from "../../loaded-code";

export const LABEL = "Notes";
export const PLACEHOLDER = "Notes (optional)";

interface Shown {
  isChanged: boolean;
  text: string;
}

const NotesForm = ({
  autoFocus,
  children,
  onShow,
  onSubmit,
  text,
}: {
  autoFocus?: boolean;
  // Goes above the field, in the same form.
  children?: ReactNode;
  onShow: (shown: Shown) => void;
  onSubmit: () => void;
  text: string;
}) => {
  const form = useAppForm({ defaultValues: { text } });
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={submit}>
      {children}
      <form.AppField name="text">
        {(field) => (
          <field.RichTextField
            autoFocus={autoFocus}
            description="Only you see these."
            label={LABEL}
            placeholder={PLACEHOLDER}
          />
        )}
      </form.AppField>
      <form.Subscribe
        selector={({ isDefaultValue, values }) => ({
          isChanged: !isDefaultValue,
          text: values.text,
        })}
      >
        {(shown) => {
          onShow(shown);

          return null;
        }}
      </form.Subscribe>
    </form>
  );
};

export const notes = () => screen.getByRole("textbox", { name: LABEL });

// A form with the field in it, holding the Markdown given, as it first appears.
export const renderNotes = (
  text = "",
  { autoFocus, children }: { autoFocus?: boolean; children?: ReactNode } = {}
) => {
  let shown: Shown = { isChanged: false, text };
  const onSubmit = vi.fn();

  const { unmount } = render(
    <NotesForm
      autoFocus={autoFocus}
      onShow={(next) => {
        shown = next;
      }}
      onSubmit={onSubmit}
      text={text}
    >
      {children}
    </NotesForm>
  );

  return {
    isChanged: () => shown.isChanged,
    onSubmit,
    unmount,
    // The Markdown the form holds.
    value: () => shown.text,
  };
};

// The same once the editor, which is loaded on demand, has arrived.
export const openNotes = async (text = "", autoFocus?: boolean) => {
  const form = renderNotes(text, { autoFocus });
  await waitForLoadedCode();
  const box = await screen.findByRole("textbox", { name: LABEL });
  // It may take focus a moment after it appears.
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });

  return { box, ...form };
};
