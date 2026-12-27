import { act, render, screen } from "@testing-library/react";
import type { SubmitEvent } from "react";
import { vi } from "vitest";

import { useAppForm } from "@/components/form/use-app-form";

export const LABEL = "Notes";
export const PLACEHOLDER = "Notes (optional)";

interface Shown {
  isChanged: boolean;
  text: string;
}

const NotesForm = ({
  autoFocus,
  onShow,
  onSubmit,
  text,
}: {
  autoFocus?: boolean;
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

// A form with only the field in it, holding the Markdown given.
export const openNotes = async (text = "", autoFocus?: boolean) => {
  let shown: Shown = { isChanged: false, text };
  const onSubmit = vi.fn();

  render(
    <NotesForm
      autoFocus={autoFocus}
      onShow={(next) => {
        shown = next;
      }}
      onSubmit={onSubmit}
      text={text}
    />
  );
  const box = await screen.findByRole("textbox", { name: LABEL });
  // It may take focus a moment after it appears.
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });

  return {
    box,
    isChanged: () => shown.isChanged,
    onSubmit,
    // The Markdown the form holds.
    value: () => shown.text,
  };
};
