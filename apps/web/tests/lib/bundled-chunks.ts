import { fileURLToPath } from "node:url";

import { build } from "vite";

export interface Chunk {
  files: string[];
  imports: string[];
  isEntry: boolean;
  name: string;
}

// What the browser gets when this source file is built.
export const bundledChunks = async (source: string): Promise<Chunk[]> => {
  const chunks: Chunk[] = [];
  const entry = fileURLToPath(new URL(`../../src/${source}`, import.meta.url));

  await build({
    build: {
      lib: { entry, formats: ["es"] },
      write: false,
    },
    configFile: false,
    logLevel: "silent",
    plugins: [
      {
        name: "list-bundled-chunks",
        generateBundle(_, bundle) {
          for (const output of Object.values(bundle)) {
            if (output.type === "chunk") {
              chunks.push({
                files: output.moduleIds,
                imports: output.imports,
                isEntry: output.isEntry,
                name: output.fileName,
              });
            }
          }
        },
      },
    ],
    resolve: { tsconfigPaths: true },
  });

  return chunks;
};

// The entry and all it imports before it can run.
export const loadedUpFront = (chunks: Chunk[]): Chunk[] => {
  const names = new Set(
    chunks.filter(({ isEntry }) => isEntry).map(({ name }) => name)
  );

  // A set also visits what is added to it on the way.
  for (const name of names) {
    for (const imported of chunks.find((chunk) => chunk.name === name)
      ?.imports ?? []) {
      names.add(imported);
    }
  }

  return chunks.filter(({ name }) => names.has(name));
};

export const filesIn = (chunks: Chunk[]) =>
  chunks.flatMap(({ files }) => files);
