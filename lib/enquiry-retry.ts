const storageKey = "rc-enquiry-pending-v1";
const retryLifetime = 24 * 60 * 60 * 1000;

type PendingEnquiry = {
  id: string;
  expiresAt: number;
  fingerprint: string | null;
  payload?: string;
};

function readPendingEnquiry(now: number): PendingEnquiry | null {
  try {
    const stored = window.sessionStorage.getItem(storageKey);
    if (!stored) return null;
    const entry = JSON.parse(stored);
    if (typeof entry?.id === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(entry.id) &&
        typeof entry.fingerprint === "string" && /^[a-f0-9]{64}$/.test(entry.fingerprint) &&
        Number.isSafeInteger(entry.expiresAt) && entry.expiresAt > now && entry.expiresAt <= now + retryLifetime) {
      return { id: entry.id, fingerprint: entry.fingerprint, expiresAt: entry.expiresAt };
    }
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // The tab can still retry in memory if storage is blocked or unreadable.
  }
  return null;
}

export function createEnquiryRetry() {
  let pending: PendingEnquiry | null = null;

  function current(now: number) {
    if (!pending || pending.expiresAt <= now) pending = readPendingEnquiry(now);
    return pending;
  }

  return {
    hasPending: () => current(Date.now()) !== null,
    async requestId(payload: string) {
      let fingerprint: string | null = null;
      try {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
        fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      } catch {
        // Keep the raw comparison in memory only if hashing is unavailable.
      }
      const now = Date.now();
      const previous = current(now);
      if (previous && (fingerprint === null ? previous.payload === payload : previous.fingerprint === fingerprint)) {
        return previous.id;
      }
      const id = crypto.randomUUID();
      const expiresAt = now + retryLifetime;
      pending = { id, expiresAt, fingerprint, ...(fingerprint === null ? { payload } : {}) };
      try {
        window.sessionStorage.removeItem(storageKey);
        if (fingerprint !== null) window.sessionStorage.setItem(storageKey, JSON.stringify({ id, fingerprint, expiresAt }));
      } catch {
        // A storage error does not prevent submission or same-page retries.
      }
      return id;
    },
    clear() {
      const id = pending?.id;
      pending = null;
      try {
        if (id && readPendingEnquiry(Date.now())?.id === id) window.sessionStorage.removeItem(storageKey);
      } catch {
        // The in-memory attempt is cleared even if storage is blocked.
      }
    },
  };
}
