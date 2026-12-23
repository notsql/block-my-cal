import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { connectPicker } from "@/routes/_auth/events/$eventId/settings/connectors/excel/-components/connect-picker";

const URL_BASE = "https://onedrive.live.com/picker";

const optionsIn = (form: HTMLFormElement | undefined) => {
  const url = new URL(form?.action ?? "");

  return JSON.parse(url.searchParams.get("filePicker") ?? "{}");
};

describe("connectPicker", () => {
  const onCancel = vi.fn();
  const onPicked = vi.fn();
  let frame: HTMLIFrameElement;
  let sent: HTMLFormElement | undefined;

  // Microsoft's side of the conversation, from its first message on.
  const greet = (source: Window | null, channelId?: string) => {
    const { port1, port2 } = new MessageChannel();
    const answers: unknown[] = [];
    port1.addEventListener("message", ({ data }) => answers.push(data));
    port1.start();
    const event = new MessageEvent("message", {
      data: {
        type: "initialize",
        channelId: channelId ?? optionsIn(sent).messaging.channelId,
      },
    });
    Object.defineProperty(event, "source", { value: source });
    Object.defineProperty(event, "ports", { value: [port2] });
    window.dispatchEvent(event);

    return { answers, port: port1 };
  };

  beforeEach(() => {
    onCancel.mockReset();
    onPicked.mockReset();
    frame = document.createElement("iframe");
    frame.name = "picker";
    document.body.append(frame);
    // jsdom cannot submit a form.
    vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(
      function submit(this: HTMLFormElement) {
        sent = this;
      }
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  const connect = () =>
    connectPicker({
      frame,
      onCancel,
      onPicked,
      pickerUrl: URL_BASE,
      token: "pick-1",
    });

  it("asks for one Excel workbook from the organiser's own OneDrive", () => {
    connect();

    expect(sent?.action.startsWith(`${URL_BASE}?`)).toBe(true);
    expect(sent?.method).toBe("post");
    expect(sent?.target).toBe("picker");
    expect(sent?.querySelector("input")?.value).toBe("pick-1");
    expect(optionsIn(sent)).toMatchObject({
      sdk: "8.0",
      commands: {
        createFolder: { enabled: false },
        upload: { enabled: false },
      },
      messaging: { origin: window.location.origin },
      selection: { mode: "single" },
      typesAndSources: { filters: [".xlsx"], mode: "files" },
    });
    // The token must not linger on the page.
    expect(document.querySelector("form")).toBe(null);
  });

  it("signs the picker in, then hands over the picked workbook", async () => {
    connect();
    const { answers, port } = greet(frame.contentWindow);

    port.postMessage({
      type: "command",
      id: 1,
      data: { command: "authenticate" },
    });
    await vi.waitFor(() => {
      expect(answers).toContainEqual({
        type: "result",
        id: 1,
        data: { result: "token", token: "pick-1" },
      });
    });
    expect(answers).toContainEqual({ type: "activate" });
    expect(answers).toContainEqual({ type: "acknowledge", id: 1 });

    port.postMessage({
      type: "command",
      id: 2,
      data: { command: "pick", items: [{ id: "book-1" }] },
    });
    await vi.waitFor(() => {
      expect(onPicked).toHaveBeenCalledWith("book-1");
    });
  });

  it("closes without picking when the organiser cancels", async () => {
    connect();
    const { port } = greet(frame.contentWindow);

    port.postMessage({ type: "command", id: 1, data: { command: "close" } });

    await vi.waitFor(() => {
      expect(onCancel).toHaveBeenCalled();
    });
    expect(onPicked).not.toHaveBeenCalled();
  });

  it("turns down commands it does not know", async () => {
    connect();
    const { answers, port } = greet(frame.contentWindow);

    port.postMessage({ type: "command", id: 1, data: { command: "dance" } });

    await vi.waitFor(() => {
      expect(answers).toContainEqual(
        expect.objectContaining({
          type: "result",
          data: expect.objectContaining({ result: "error" }),
        })
      );
    });
  });

  it("ignores messages from any other window or channel", async () => {
    connect();
    const stranger = greet(window);
    const wrongChannel = greet(frame.contentWindow, "other");
    const real = greet(frame.contentWindow);

    await vi.waitFor(() => {
      expect(real.answers).toContainEqual({ type: "activate" });
    });
    expect(stranger.answers).toEqual([]);
    expect(wrongChannel.answers).toEqual([]);
  });

  it("stops listening once disconnected", async () => {
    const disconnect = connect();
    const { answers, port } = greet(frame.contentWindow);
    await vi.waitFor(() => {
      expect(answers).toContainEqual({ type: "activate" });
    });

    disconnect();
    port.postMessage({ type: "command", id: 1, data: { command: "close" } });
    const late = greet(frame.contentWindow);
    connect();
    const next = greet(frame.contentWindow);

    await vi.waitFor(() => {
      expect(next.answers).toContainEqual({ type: "activate" });
    });
    expect(late.answers).toEqual([]);
    expect(onCancel).not.toHaveBeenCalled();
  });
});
