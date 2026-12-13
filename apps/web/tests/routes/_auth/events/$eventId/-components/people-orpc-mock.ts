import { vi } from "vitest";

// One spy per procedure the Teams and Hosts tabs call.
export const calls = {
  createTeam: vi.fn(),
  updateTeam: vi.fn(),
  deleteTeam: vi.fn(),
  invite: vi.fn(),
  resendInvite: vi.fn(),
  setRole: vi.fn(),
  setTeams: vi.fn(),
  remove: vi.fn(),
};

const mutation = (fn: unknown) => ({
  mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
});

export const orpcMock = {
  orpc: {
    team: {
      create: mutation(calls.createTeam),
      update: mutation(calls.updateTeam),
      delete: mutation(calls.deleteTeam),
      list: { key: () => ["team", "list"] },
    },
    eventMember: {
      invite: { ...mutation(calls.invite), call: calls.invite },
      resendInvite: mutation(calls.resendInvite),
      setRole: mutation(calls.setRole),
      setTeams: mutation(calls.setTeams),
      remove: mutation(calls.remove),
      list: { key: () => ["eventMember", "list"] },
    },
    event: {
      dashboard: { key: () => ["event", "dashboard"] },
      list: { key: () => ["event", "list"] },
    },
  },
};

export const resetCalls = () => {
  for (const fn of Object.values(calls)) {
    fn.mockReset().mockResolvedValue({});
  }
};
