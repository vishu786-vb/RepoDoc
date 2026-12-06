/**
 * In-memory cache using JavaScript Map.
 * Stores data with a 1-hour expiration time (TTL).
 * No database required.
 */
class MemoryCache {
  constructor(defaultTtlMs = 60 * 60 * 1000) {
    this.store = new Map();
    this.defaultTtlMs = defaultTtlMs;
  }

  /**
   * Retrieves an item from cache if not expired.
   *
   * @param {string} key
   * @returns {any|null}
   */
  get(key) {
    const item = this.store.get(key);
    if (!item) return null;

    if (Date.now() > item.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return item.data;
  }

  /**
   * Saves an item to cache with TTL.
   *
   * @param {string} key
   * @param {any} data
   * @param {number} [ttlMs]
   */
  set(key, data, ttlMs = this.defaultTtlMs) {
    this.store.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
  }

  /**
   * Deletes a key from cache.
   *
   * @param {string} key
   */
  delete(key) {
    return this.store.delete(key);
  }

  /**
   * Clears the entire cache.
   */
  clear() {
    this.store.clear();
  }
}

module.exports = new MemoryCache();
