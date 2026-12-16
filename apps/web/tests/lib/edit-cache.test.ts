import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { editCache } from "@/lib/edit-cache";

const LIST = ["team", "list"];

describe("editCache", () => {
  it("changes every cached copy of a query before the server answers", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([...LIST, { eventId: "a" }], ["Tech"]);
    queryClient.setQueryData([...LIST, { eventId: "b" }], ["Design"]);

    await editCache<string[]>(queryClient, LIST, (names) => [...names, "New"]);

    expect(queryClient.getQueryData([...LIST, { eventId: "a" }])).toEqual([
      "Tech",
      "New",
    ]);
    expect(queryClient.getQueryData([...LIST, { eventId: "b" }])).toEqual([
      "Design",
      "New",
    ]);
  });

  it("puts everything back when the change is undone", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([...LIST, { eventId: "a" }], ["Tech"]);

    const undo = await editCache<string[]>(queryClient, LIST, () => []);
    undo();

    expect(queryClient.getQueryData([...LIST, { eventId: "a" }])).toEqual([
      "Tech",
    ]);
  });

  it("leaves a query that has not loaded alone", async () => {
    const queryClient = new QueryClient();

    await editCache<string[]>(queryClient, LIST, (names) => [...names, "New"]);

    expect(
      queryClient.getQueryData([...LIST, { eventId: "a" }])
    ).toBeUndefined();
  });
});
