export const RoleMarkKind = {
  Organiser: "organiser",
  Host: "host",
  Guest: "guest",
} as const;
export type RoleMarkKind = (typeof RoleMarkKind)[keyof typeof RoleMarkKind];

const OrganiserMark = () => (
  <>
    <span className="bg-primary h-3 w-5 rounded-sm" />
    <span className="bg-primary h-3 w-5 rounded-sm" />
  </>
);

const HostMark = () => <span className="bg-team-1 h-5 w-1 rounded-full" />;

const GuestMark = () => <span className="bg-primary h-3 w-8 rounded-sm" />;

const MARK = {
  [RoleMarkKind.Organiser]: OrganiserMark,
  [RoleMarkKind.Host]: HostMark,
  [RoleMarkKind.Guest]: GuestMark,
};

// A tiny mark in the timetable's own language: slots sent together, a free lane, a picked slot.
export const RoleMark = ({ kind }: { kind: RoleMarkKind }) => {
  const Mark = MARK[kind];

  return (
    <span aria-hidden="true" className="flex w-12 items-center gap-1">
      <Mark />
    </span>
  );
};
