// Code fetched only once it is needed, and kept. `load` gives undefined if it can't be fetched.
export const onDemand = <Code>(fetchCode: () => Promise<Code>) => {
  let loaded: Code | undefined;

  const load = async (): Promise<Code | undefined> => {
    try {
      loaded = await fetchCode();
    } catch {
      // The next call tries again.
    }

    return loaded;
  };

  return { load, loaded: () => loaded };
};

export type OnDemand<Code> = ReturnType<typeof onDemand<Code>>;
