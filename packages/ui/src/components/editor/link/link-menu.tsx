import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";

import { useRichTextEditorContext } from "../core/context";
import type { LinkDetails, LinkFormTarget, LinkInput } from "../core/link";
import { useLinkMenu, useLinkMenuPosition } from "../core/use-link-menu";
import { Button as FormButton } from "../primitives/button";
import { Input } from "../primitives/input";
import { Button, Icon, Separator } from "../ui";
import { cn } from "../ui/utils";

interface LinkPreviewProps {
  editable: boolean;
  link: LinkDetails;
  onCopy: () => Promise<boolean>;
  onEdit: () => void;
  onOpen: () => void;
  onRemove: () => void;
}

const LinkPreview = ({
  editable,
  link,
  onCopy,
  onEdit,
  onOpen,
  onRemove,
}: LinkPreviewProps) => {
  const { icons, labels } = useRichTextEditorContext();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    []
  );

  const copy = async () => {
    if (!(await onCopy())) {
      return;
    }
    setCopied(true);
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="rte-link-preview flex h-10 max-w-[min(28rem,calc(100vw-1rem))] gap-0.5 px-1 items-center">
      <span
        className="rte-link-preview-url min-w-0 px-2 text-[0.8125rem] text-muted-foreground truncate"
        title={link.href}
      >
        {link.href}
      </span>
      <Separator />
      <Button
        aria-label={labels.linkCardOpen}
        onClick={onOpen}
        title={labels.linkCardOpen}
      >
        <Icon>{icons.linkOpenIcon}</Icon>
      </Button>
      <Button
        aria-label={labels.linkCardCopy}
        onClick={copy}
        title={labels.linkCardCopy}
      >
        <Icon>{copied ? icons.linkCopiedIcon : icons.linkCopyIcon}</Icon>
      </Button>
      {editable && (
        <>
          <Button
            aria-label={labels.linkCardEdit}
            onClick={onEdit}
            title={labels.linkCardEdit}
          >
            <Icon>{icons.linkEditIcon}</Icon>
          </Button>
          <Button
            aria-label={labels.linkCardRemove}
            onClick={onRemove}
            title={labels.linkCardRemove}
          >
            <Icon>{icons.unlinkControlIcon}</Icon>
          </Button>
        </>
      )}
      <span aria-live="polite" className="sr-only">
        {copied ? labels.linkCardCopied : ""}
      </span>
    </div>
  );
};

interface LinkFormProps {
  forcedTarget: boolean;
  onRemove: () => void;
  onSubmit: (input: LinkInput) => "invalid" | null;
  target: LinkFormTarget;
}

const LinkForm = ({
  forcedTarget,
  onRemove,
  onSubmit,
  target,
}: LinkFormProps) => {
  const { labels } = useRichTextEditorContext();
  const id = useId();
  const urlRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(target.text);
  const [href, setHref] = useState(target.href);
  const [newTab, setNewTab] = useState(target.newTab);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    urlRef.current?.focus();
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setInvalid(onSubmit({ href, newTab, text }) === "invalid");
  };

  return (
    <form
      className="rte-link-editor flex w-72 max-w-[calc(100vw-1rem)] gap-2.5 p-2.5 flex-col"
      onSubmit={submit}
    >
      {target.textEditable && (
        <div className="rte-link-editor-field flex gap-1.5 flex-col">
          <label
            className="rte-link-editor-label text-xs font-medium text-muted-foreground"
            htmlFor={`${id}-text`}
          >
            {labels.linkEditorTextLabel}
          </label>
          <Input
            className="rte-link-editor-text text-sm"
            id={`${id}-text`}
            onChange={(event) => setText(event.target.value)}
            placeholder={labels.linkEditorTextPlaceholder}
            value={text}
          />
        </div>
      )}
      <div className="rte-link-editor-field flex gap-1.5 flex-col">
        <label
          className="rte-link-editor-label text-xs font-medium text-muted-foreground"
          htmlFor={`${id}-url`}
        >
          {labels.linkEditorInputLabel}
        </label>
        <Input
          aria-describedby={invalid ? `${id}-error` : undefined}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          className="rte-link-editor-input text-sm"
          id={`${id}-url`}
          inputMode="url"
          onChange={(event) => {
            setHref(event.target.value);
            setInvalid(false);
          }}
          placeholder={labels.linkEditorInputPlaceholder}
          ref={urlRef}
          spellCheck={false}
          value={href}
        />
        {invalid && (
          <p
            className="rte-link-editor-error text-xs text-destructive"
            id={`${id}-error`}
            role="alert"
          >
            {labels.linkEditorInvalidUrl}
          </p>
        )}
      </div>
      {!forcedTarget && (
        <label className="rte-link-editor-new-tab flex gap-2 text-xs text-muted-foreground cursor-pointer items-center">
          <input
            checked={newTab}
            className="rte-link-editor-checkbox size-3.5 accent-primary cursor-pointer"
            onChange={(event) => setNewTab(event.target.checked)}
            type="checkbox"
          />
          {labels.linkEditorExternalLink}
        </label>
      )}
      <div className="rte-link-editor-actions flex justify-end gap-1.5 items-center">
        {target.existing && (
          <FormButton
            className="rte-link-editor-remove mr-auto text-destructive hover:text-destructive"
            onClick={onRemove}
            size="sm"
            type="button"
            variant="ghost"
          >
            {labels.linkEditorRemove}
          </FormButton>
        )}
        <FormButton
          className="rte-link-editor-save h-7"
          size="sm"
          type="submit"
        >
          {labels.linkEditorSave}
        </FormButton>
      </div>
    </form>
  );
};

export const LinkMenu = () => {
  const { editable, editor, labels } = useRichTextEditorContext();
  const { actions, cardHandlers, cardRef, forcedTarget, view } =
    useLinkMenu(editor);
  let range: LinkDetails | LinkFormTarget | null = null;
  if (view.kind === "preview") {
    range = view.link;
  } else if (view.kind === "form") {
    range = view.target;
  }
  const position = useLinkMenuPosition(editor, range);

  if (view.kind === "closed" || typeof document === "undefined") {
    return null;
  }

  const isForm = view.kind === "form";
  let label = labels.linkCardLabel;
  if (isForm) {
    label = view.target.existing
      ? labels.linkEditorEditTitle
      : labels.linkEditorAddTitle;
  }

  return createPortal(
    <div
      aria-label={label}
      className={cn(
        "rte-link-menu z-50 animate-rte-bubble-pop-in rounded-lg border border-[color-mix(in_srgb,var(--border)_60%,transparent)] bg-popover text-popover-foreground shadow-[0_8px_30px_-12px_rgb(0_0_0/0.15)]",
        isForm && "rte-link-menu--form rounded-xl"
      )}
      data-state={view.kind}
      ref={(node) => {
        cardRef.current = node;
        position.ref(node);
      }}
      role={isForm ? "dialog" : "group"}
      style={position.style}
      {...cardHandlers}
    >
      {isForm ? (
        <LinkForm
          forcedTarget={forcedTarget}
          key={view.id}
          onRemove={() => actions.remove(view.target)}
          onSubmit={actions.apply}
          target={view.target}
        />
      ) : (
        <LinkPreview
          editable={editable && Boolean(editor?.isEditable)}
          link={view.link}
          onCopy={() => actions.copy(view.link)}
          onEdit={() => actions.edit(view.link)}
          onOpen={() => actions.open(view.link)}
          onRemove={() => actions.remove(view.link)}
        />
      )}
    </div>,
    document.body
  );
};
