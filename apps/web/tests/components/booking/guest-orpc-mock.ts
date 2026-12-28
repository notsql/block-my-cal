import { ORPCError } from "@orpc/client";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { vi } from "vitest";

// The link of a guest who has just booked.
export const NEW_TOKEN = "tok_new";

// One spy per procedure the guest pages call.
export const calls = {
  accept: vi.fn(),
  cancel: vi.fn(),
  changeAnswers: vi.fn(),
  changeSlots: vi.fn(),
  getMine: vi.fn(),
  getPublic: vi.fn(),
  openSlots: vi.fn(),
  saveDraft: vi.fn(),
  sendCode: vi.fn(),
  slots: vi.fn(),
  submit: vi.fn(),
  verifyCode: vi.fn(),
};

// The spies see the input alone, without oRPC's own call options.
const withInput = (spy: (input: unknown) => unknown) => (input: unknown) =>
  spy(input);

const client = {
  event: { getPublic: withInput(calls.getPublic) },
  guestBooking: {
    accept: withInput(calls.accept),
    cancel: withInput(calls.cancel),
    changeAnswers: withInput(calls.changeAnswers),
    changeSlots: withInput(calls.changeSlots),
    getMine: withInput(calls.getMine),
    saveDraft: withInput(calls.saveDraft),
    sendCode: withInput(calls.sendCode),
    submit: withInput(calls.submit),
    verifyCode: withInput(calls.verifyCode),
  },
  guestSlot: {
    list: withInput(calls.slots),
    listOpen: withInput(calls.openSlots),
  },
};

// Behind the real query utils, so cache keys are the app's own.
export const orpcMock = {
  client,
  orpc: createTanstackQueryUtils(client as never) as unknown as {
    event: { getPublic: { key: () => readonly unknown[] } };
  },
};

export const resetCalls = () => {
  for (const spy of Object.values(calls)) {
    spy.mockReset().mockResolvedValue({});
  }

  calls.openSlots.mockResolvedValue([]);
  calls.submit.mockResolvedValue({ token: NEW_TOKEN });
};

export const refusal = (code: string, message: string) =>
  new ORPCError(code, { message: `[guestBooking] ${message}` });
