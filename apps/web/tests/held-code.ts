import { onTestFinished, vi } from "vitest";

import { waitForLoadedCode } from "./loaded-code";

// Modules as an import finds them while their code is on its way: held back until `arrive`, or
// refused from `fail` until `recover`. Reset the modules, then call this before importing anything
// that may load them. It is over with the test.
export const holdCode = (modules: string[]) => {
  let answer = Promise.withResolvers<undefined>();
  const asked = vi.fn();

  const refuse = () => {
    // Not a stray rejection where nothing has asked for it.
    answer.promise.catch(() => undefined);
    answer.reject(new Error("Failed to fetch dynamically imported module"));
  };

  const answerFor = async (module: string): Promise<object> => {
    asked();
    await answer.promise;

    return await vi.importActual(module);
  };

  for (const module of modules) {
    vi.doMock(module, () => answerFor(module));
  }

  onTestFinished(() => {
    for (const module of modules) {
      vi.doUnmock(module);
    }
    refuse();
  });

  return {
    arrive: async () => {
      answer.resolve(undefined);
      await waitForLoadedCode();
    },
    fail: async () => {
      refuse();
      await waitForLoadedCode();
    },
    // From here on, asking again waits for a new answer. A browser forgets a failed import, but
    // the test runner keeps whatever imported it, so all modules start afresh.
    recover: () => {
      vi.resetModules();
      answer = Promise.withResolvers<undefined>();
    },
    // How often any of it has been asked for.
    requests: () => asked.mock.calls.length,
  };
};

// Imports something that must not need held code to be there first.
export const importWithout = async <Module>(
  load: () => Promise<Module>
): Promise<Module> => {
  const late = Promise.withResolvers<never>();
  const timer = setTimeout(() => {
    late.reject(new Error("It can't be shown before the held code arrives"));
  }, 8000);

  try {
    return await Promise.race([load(), late.promise]);
  } finally {
    clearTimeout(timer);
  }
};
