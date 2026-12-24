// A just-enough IndexedDB for `imageStore.ts`: one object store, async
// requests with onsuccess/onerror. `rows` is what a person with the browser
// profile could read, so tests assert on it directly.
export const rows = new Map<string, string>()

function request<T>(run: () => T): IDBRequest<T> {
  const r = {} as { result: T; error: unknown; onsuccess?: () => void; onerror?: () => void }
  queueMicrotask(() => {
    try { r.result = run(); r.onsuccess?.() } catch (e) { r.error = e; r.onerror?.() }
  })
  return r as unknown as IDBRequest<T>
}
const store = {
  put: (v: string, k: string) => request(() => { rows.set(k, v); return k }),
  get: (k: string) => request(() => rows.get(k)),
  delete: (k: string) => request(() => { rows.delete(k) }),
  getAllKeys: () => request(() => [...rows.keys()]),
}
const db = { transaction: () => ({ objectStore: () => store }), createObjectStore: () => store }

export function installFakeIndexedDB() {
  rows.clear()
  ;(globalThis as { indexedDB?: unknown }).indexedDB = {
    open: () => {
      const r = { result: db } as { result: typeof db; onsuccess?: () => void; onupgradeneeded?: () => void }
      queueMicrotask(() => r.onsuccess?.())
      return r
    },
  }
}
