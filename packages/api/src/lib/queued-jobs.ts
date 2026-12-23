import { AsyncLocalStorage } from "node:async_hooks";

// Follows each call through its own awaits, so requests sharing a Worker isolate stay apart.
const tracker = new AsyncLocalStorage<{ queued: boolean }>();

// Called by the job service once it has added at least one row. Does nothing when no
// trackQueuedJobs is running, as in the cron.
export const markJobsQueued = (): void => {
  const tracked = tracker.getStore();

  if (tracked) {
    tracked.queued = true;
  }
};

export const trackQueuedJobs = async <T>(
  run: () => Promise<T>
): Promise<{ queued: boolean; result: T }> => {
  const tracked = { queued: false };

  const result = await tracker.run(tracked, run);

  return { queued: tracked.queued, result };
};
