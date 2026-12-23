import { z } from "zod";

// Microsoft's file picker: a page of theirs in an iframe, which talks to this one in messages.
// https://learn.microsoft.com/onedrive/developer/controls/file-pickers

const helloSchema = z.object({
  channelId: z.string(),
  type: z.literal("initialize"),
});
const commandSchema = z.object({
  data: z.object({
    command: z.string(),
    items: z.array(z.object({ id: z.string() })).optional(),
  }),
  id: z.number(),
  type: z.literal("command"),
});

const optionsFor = (channelId: string) => ({
  sdk: "8.0",
  authentication: {},
  // The token only reads.
  commands: { createFolder: { enabled: false }, upload: { enabled: false } },
  entry: { oneDrive: { files: {} } },
  messaging: { channelId, origin: window.location.origin },
  selection: { mode: "single" },
  // Files shared by others live in drives the sync cannot write to.
  typesAndSources: {
    filters: [".xlsx"],
    mode: "files",
    pivots: { oneDrive: true, recent: false, shared: false },
  },
});

// The token goes in a form rather than the address, where it would be logged.
const loadPicker = (
  frame: HTMLIFrameElement,
  request: { channelId: string; pickerUrl: string; token: string }
): void => {
  const url = new URL(request.pickerUrl);
  url.searchParams.set(
    "filePicker",
    JSON.stringify(optionsFor(request.channelId))
  );
  url.searchParams.set("locale", "en-gb");

  const form = document.createElement("form");
  form.action = url.toString();
  form.method = "POST";
  form.target = frame.name;
  const input = document.createElement("input");
  input.type = "hidden";
  input.name = "access_token";
  input.value = request.token;
  form.append(input);
  document.body.append(form);
  form.submit();
  form.remove();
};

// Loads the picker into the frame, which needs a name, and returns a function that stops
// listening to it.
export const connectPicker = ({
  frame,
  onCancel,
  onPicked,
  pickerUrl,
  token,
}: {
  frame: HTMLIFrameElement;
  onCancel: () => void;
  onPicked: (workbookId: string) => void;
  pickerUrl: string;
  token: string;
}): (() => void) => {
  const channelId = crypto.randomUUID();
  const listening = new AbortController();
  const { signal } = listening;

  const answer = (port: MessagePort, message: unknown) => {
    const parsed = commandSchema.safeParse(message);

    if (!parsed.success) {
      return;
    }

    const { data, id } = parsed.data;
    const reply = (result: object) => {
      port.postMessage({ type: "result", id, data: result });
    };
    port.postMessage({ type: "acknowledge", id });

    if (data.command === "authenticate") {
      reply({ result: "token", token });
      return;
    }

    if (data.command === "close") {
      onCancel();
      return;
    }

    const [picked] = data.items ?? [];

    if (data.command === "pick" && picked) {
      reply({ result: "success" });
      onPicked(picked.id);
      return;
    }

    reply({
      result: "error",
      error: { code: "unsupportedCommand", message: data.command },
    });
  };

  window.addEventListener(
    "message",
    (event) => {
      const hello = helloSchema.safeParse(event.data);
      const [port] = event.ports;

      if (
        event.source !== frame.contentWindow ||
        hello.data?.channelId !== channelId ||
        !port
      ) {
        return;
      }

      port.addEventListener(
        "message",
        ({ data }) => {
          answer(port, data);
        },
        { signal }
      );
      port.start();
      port.postMessage({ type: "activate" });
    },
    { signal }
  );

  loadPicker(frame, { channelId, pickerUrl, token });

  return () => {
    listening.abort();
  };
};
