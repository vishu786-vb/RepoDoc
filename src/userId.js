/**
 * Anonymous per-browser identity.
 *
 * Generates a UUID once, stores it in localStorage, and reuses it forever.
 * Sent as the `x-user-id` header on every API call so the backend can scope
 * saved records to this browser.
 */

const STORAGE_KEY = 'repodoc_uid'

export function getUserId() {
  let id = null
  try {
    id = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    /* localStorage unavailable (private mode) — fall through to ephemeral id */
  }

  if (!id || !/^[a-zA-Z0-9-]{8,64}$/.test(id)) {
    id = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    try {
      window.localStorage.setItem(STORAGE_KEY, id)
    } catch {
      /* ephemeral only */
    }
  }

  return id
}

/** Headers to merge into every API request. */
export function userHeaders() {
  return { 'x-user-id': getUserId() }
}
