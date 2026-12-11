export const actorId = "00000000-0000-4000-8000-000000000001";
export const targetId = "00000000-0000-4000-8000-000000000002";

export function testAuth({
  token = "valid",
  aal = "aal2",
  profile = { id: actorId, display_name: "Synthetic Viewer", role: "viewer", is_active: true },
} = {}) {
  const calls = [];
  return {
    calls,
    async identify() {
      calls.push("identify");
      if (token === "unavailable") throw new Error("Test service unavailable");
      return token === "valid" ? { id: actorId, aal } : null;
    },
    async findProfile(id) {
      calls.push("findProfile");
      if (id !== actorId) throw new Error("Unexpected lookup");
      return profile;
    },
    async signIn(email, password) {
      calls.push("signIn");
      if (email !== "viewer@example.test" || password !== "synthetic-password") return false;
      token = "valid";
      return true;
    },
    async signOut() { calls.push("signOut"); token = null; },
    async listProfiles() { throw new Error("Not used by these tests"); },
    async changeProfile(change) { calls.push(change); return "changed"; },
  };
}
