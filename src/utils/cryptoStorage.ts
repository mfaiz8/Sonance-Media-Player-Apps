const KEYSTORE_DB = 'sonance_keystore';
const KEYSTORE_STORE = 'keys';
const MASTER_KEY_ID = 'local_aes_gcm_v1';

export interface EncryptedEnvelope {
  __enc: 1;
  alg: 'AES-GCM';
  iv: string;
  ct: string;
}

let cachedMasterKey: CryptoKey | null = null;

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function hasSubtleCrypto(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.crypto !== 'undefined' &&
    typeof window.crypto.subtle !== 'undefined'
  );
}

function openKeystore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(KEYSTORE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KEYSTORE_STORE)) {
        db.createObjectStore(KEYSTORE_STORE, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getOrCreateMasterKey(): Promise<CryptoKey | null> {
  if (!hasSubtleCrypto() || typeof indexedDB === 'undefined') {
    return null;
  }
  if (cachedMasterKey) {
    return cachedMasterKey;
  }

  try {
    const db = await openKeystore();
    const existing = await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = db.transaction(KEYSTORE_STORE, 'readonly');
      const req = tx.objectStore(KEYSTORE_STORE).get(MASTER_KEY_ID);
      req.onsuccess = () => {
        const record = req.result as {id: string; key: CryptoKey} | undefined;
        resolve(record?.key ?? null);
      };
      req.onerror = () => reject(req.error);
    });

    if (existing) {
      db.close();
      cachedMasterKey = existing;
      return existing;
    }

    // Generate a non-extractable 256-bit AES-GCM key held natively by browser keystore
    const generated = await window.crypto.subtle.generateKey(
      {name: 'AES-GCM', length: 256},
      false,
      ['encrypt', 'decrypt']
    );

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KEYSTORE_STORE, 'readwrite');
      tx.objectStore(KEYSTORE_STORE).put({id: MASTER_KEY_ID, key: generated});
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    db.close();
    cachedMasterKey = generated;
    return generated;
  } catch {
    return null;
  }
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<EncryptedEnvelope>;
  return (
    candidate.__enc === 1 &&
    candidate.alg === 'AES-GCM' &&
    typeof candidate.iv === 'string' &&
    typeof candidate.ct === 'string'
  );
}

export async function encryptJson<T>(value: T): Promise<EncryptedEnvelope | T> {
  const key = await getOrCreateMasterKey();
  if (!key) {
    return value;
  }

  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(value));
  const cipherBuffer = await window.crypto.subtle.encrypt(
    {name: 'AES-GCM', iv},
    key,
    encoded
  );

  return {
    __enc: 1,
    alg: 'AES-GCM',
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptJson<T>(payload: unknown): Promise<T | null> {
  if (!isEncryptedEnvelope(payload)) {
    return (payload as T) ?? null;
  }

  const key = await getOrCreateMasterKey();
  if (!key) {
    return null;
  }

  try {
    const iv = base64ToBytes(payload.iv);
    const cipherBytes = base64ToBytes(payload.ct);
    const plainBuffer = await window.crypto.subtle.decrypt(
      {name: 'AES-GCM', iv: new Uint8Array(iv)},
      key,
      new Uint8Array(cipherBytes)
    );
    const json = new TextDecoder().decode(plainBuffer);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export async function hashSensitiveId(rawInput: string, length = 24): Promise<string> {
  if (hasSubtleCrypto()) {
    const data = new TextEncoder().encode(rawInput);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return hex.slice(0, length);
  }

  // Deterministic non-PII fallback hash
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < rawInput.length; i++) {
    const c = rawInput.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.slice(
    0,
    length
  );
}

const SAFE_RASTER_DATA_URI =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;

export function sanitizeImageUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (trimmed.startsWith('blob:')) {
    return trimmed;
  }
  if (SAFE_RASTER_DATA_URI.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function maskEmail(email: string | null | undefined): string {
  if (!email) return 'Account connected';
  const atIndex = email.indexOf('@');
  if (atIndex <= 1) return '***@***';
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function sanitizeHexColor(
  color: string | undefined | null,
  fallback = '#10b981'
): string {
  if (typeof color !== 'string') return fallback;
  const trimmed = color.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}
