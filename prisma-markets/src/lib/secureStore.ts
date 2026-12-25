// Encrypted storage on this device for anything private: the AI model key you give the agent and the
// wallets you follow for alerts. Values are sealed with AES-256-GCM (a cipher that keeps 128-bit security
// even against a quantum computer) under a key that is generated in the browser, marked non-extractable
// and kept in IndexedDB: page scripts can use it but can never read it out. localStorage only ever holds
// ciphertext. Where IndexedDB is unavailable (some private windows) values stay in memory for the session.
const PREFIX = 'sec:'
const LEGACY = ['verdex-agent-key', 'verdex-push-follow'] // stored in plain text by earlier versions
const mem = new Map<string, string>()
let key: CryptoKey | null = null
let state: 'off' | 'encrypted' | 'memory' = 'off'

export const secureStatus = () => ({ state, items: mem.size })

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('assetria-secure', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('k')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
async function loadKey(): Promise<CryptoKey> {
  const db = await idb()
  const found = await req(db.transaction('k').objectStore('k').get('aes')) as CryptoKey | undefined
  if (found) return found
  const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  await req(db.transaction('k', 'readwrite').objectStore('k').put(k, 'aes'))
  return k
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const AAD = new TextEncoder().encode('assetria-secure-v1')

async function encrypt(name: string, value: string) {
  if (!key) return
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, new TextEncoder().encode(value)))
  localStorage.setItem(PREFIX + name, `${b64(iv)}.${b64(ct)}`)
}
async function decrypt(blob: string): Promise<string | null> {
  if (!key) return null
  const [iv, ct] = blob.split('.')
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: AAD }, key, unb64(ct))
    return new TextDecoder().decode(plain)
  } catch {
    return null
  }
}

// Call once before the app renders: opens the key and decrypts the stored values into memory.
export async function initSecureStore() {
  try {
    key = await loadKey()
    state = 'encrypted'
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k?.startsWith(PREFIX)) continue
      const v = await decrypt(localStorage.getItem(k) ?? '')
      if (v !== null) mem.set(k.slice(PREFIX.length), v)
    }
    // Move values that earlier versions kept in plain text into the encrypted store.
    for (const name of LEGACY) {
      const plain = localStorage.getItem(name)
      if (plain === null) continue
      if (!mem.has(name)) mem.set(name, plain)
      await encrypt(name, mem.get(name)!)
      localStorage.removeItem(name)
    }
  } catch {
    state = 'memory'
    for (const name of LEGACY) {
      const plain = localStorage.getItem(name)
      if (plain !== null) mem.set(name, plain)
    }
  }
}

export function getSecure(name: string): string | null {
  return mem.get(name) ?? null
}
export function setSecure(name: string, value: string | null) {
  if (value === null) {
    mem.delete(name)
    try {
      localStorage.removeItem(PREFIX + name)
      localStorage.removeItem(name)
    } catch {
      /* storage unavailable */
    }
    return
  }
  mem.set(name, value)
  if (state === 'encrypted') void encrypt(name, value).catch(() => {})
}
