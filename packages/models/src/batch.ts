// The reads that may share one request. Only reads belong here: every query in a request uses the
// same database connection, so a write in a batch would land in another call's transaction.
export const BATCHED_READS: readonly string[] = [
  "event.list",
  "event.get",
  "team.list",
  "guest.list",
  "eventMember.list",
  "meeting.list",
  "meeting.listMine",
  "meetingEdit.options",
  "room.list",
  "form.get",
  "availabilityBlock.list",
  "connection.list",
];

// Where the web app sends a batch, after the RPC prefix.
export const BATCH_PATH = "/__batch__";
