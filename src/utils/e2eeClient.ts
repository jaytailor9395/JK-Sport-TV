// End-to-End Encryption (ECDH P-256 + HKDF-SHA256 + AES-256-GCM + SHA-256)
// and Encrypted Local Vault + Salted SHA-256 PIN + WebAuthn Fingerprint Lock helpers

export interface EncryptedEnvelope {
  iv: string;
  tag: string;
  cipher: string;
  sha256?: string;
  ts: number;
  seq: number;
}

export interface PinLockRecord {
  saltHex: string;
  hashHex: string;
  pinLength: number;
}

interface E2eeClientSession {
  sessionId: string;
  aesKey: CryptoKey;
  expiresAt: number;
  clientSeq: number;
}

let activeSession: E2eeClientSession | null = null;
let handshakePromise: Promise<E2eeClientSession> | null = null;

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

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(bytes));
    return bytesToHex(new Uint8Array(digest));
  }
  // Deterministic fallback hash only if WebCrypto subtle is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
}

export async function sha256HexText(text: string): Promise<string> {
  return sha256HexBytes(new TextEncoder().encode(text));
}

export async function performE2eeHandshake(): Promise<E2eeClientSession> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('WebCrypto unavailable');
  }

  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );

  const clientPubSpki = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  const clientNonce = crypto.getRandomValues(new Uint8Array(16));

  const res = await fetch('/api/e2ee/handshake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      clientPubKey: bytesToBase64(new Uint8Array(clientPubSpki)),
      clientNonce: bytesToBase64(clientNonce),
      clientType: 'web',
    }),
  });

  if (!res.ok) {
    throw new Error(`Handshake HTTP ${res.status}`);
  }

  const payload = (await res.json()) as {
    sessionId: string;
    serverPubKeySpkiB64: string;
    serverNonceB64: string;
    proofSha256: string;
    expiresInSec: number;
  };

  const serverPubDer = base64ToBytes(payload.serverPubKeySpkiB64);
  const serverNonce = base64ToBytes(payload.serverNonceB64);

  const serverPublicKey = await crypto.subtle.importKey(
    'spki',
    toArrayBuffer(serverPubDer),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const sharedBits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: serverPublicKey },
    keyPair.privateKey,
    256
  );

  const hkdfKey = await crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveBits']);
  const salt = concatBytes(clientNonce, serverNonce);
  const info = new TextEncoder().encode('JKSPORT_E2EE_V2');

  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: toArrayBuffer(salt), info: toArrayBuffer(info) },
    hkdfKey,
    256
  );

  const derivedBytes = new Uint8Array(derivedBits);
  const expectedProof = await sha256HexBytes(
    concatBytes(derivedBytes, clientNonce, serverNonce, new TextEncoder().encode(payload.sessionId))
  );
  if (expectedProof !== payload.proofSha256) {
    throw new Error('Server E2EE proof SHA-256 mismatch');
  }

  const aesKey = await crypto.subtle.importKey(
    'raw',
    derivedBits,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );

  const session: E2eeClientSession = {
    sessionId: payload.sessionId,
    aesKey,
    expiresAt: Date.now() + Math.max(60, (payload.expiresInSec || 1800) - 60) * 1000,
    clientSeq: 0,
  };
  activeSession = session;
  return session;
}

async function getValidSession(): Promise<E2eeClientSession> {
  if (activeSession && Date.now() < activeSession.expiresAt) {
    return activeSession;
  }
  if (!handshakePromise) {
    handshakePromise = performE2eeHandshake().finally(() => {
      handshakePromise = null;
    });
  }
  return handshakePromise;
}

async function encryptPayload(
  session: E2eeClientSession,
  payload: unknown
): Promise<{ envelope: EncryptedEnvelope; cipherSha256: string }> {
  session.clientSeq += 1;
  const seq = session.clientSeq;
  const ts = Date.now();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = new TextEncoder().encode(`${session.sessionId}:${seq}:${ts}`);
  const plainBytes = new TextEncoder().encode(JSON.stringify(payload));

  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(aad), tagLength: 128 },
      session.aesKey,
      toArrayBuffer(plainBytes)
    )
  );

  const cipherBytes = encrypted.slice(0, encrypted.length - 16);
  const tagBytes = encrypted.slice(encrypted.length - 16);
  const cipherSha256 = await sha256HexBytes(cipherBytes);

  return {
    envelope: {
      iv: bytesToBase64(iv),
      tag: bytesToBase64(tagBytes),
      cipher: bytesToBase64(cipherBytes),
      ts,
      seq,
    },
    cipherSha256,
  };
}

async function decryptPayload<T>(
  session: E2eeClientSession,
  envelope: EncryptedEnvelope,
  headerSha?: string | null
): Promise<T> {
  const cipherBytes = base64ToBytes(envelope.cipher);
  const computedSha = await sha256HexBytes(cipherBytes);
  if (envelope.sha256 && envelope.sha256 !== computedSha) {
    throw new Error('Encrypted payload SHA-256 mismatch');
  }
  if (headerSha && headerSha.toLowerCase() !== computedSha) {
    throw new Error('Header SHA-256 mismatch');
  }

  const iv = base64ToBytes(envelope.iv);
  const tag = base64ToBytes(envelope.tag);
  const combined = concatBytes(cipherBytes, tag);
  const aad = new TextEncoder().encode(`${session.sessionId}:${envelope.seq}:${envelope.ts}`);

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(aad), tagLength: 128 },
    session.aesKey,
    toArrayBuffer(combined)
  );

  return JSON.parse(new TextDecoder().decode(decrypted)) as T;
}

export async function callE2eeRpc<T>(
  action: string,
  params: Record<string, unknown> = {},
  timeoutMs = 15000
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const session = await getValidSession();
    const { envelope, cipherSha256 } = await encryptPayload(session, { action, params });
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch('/api/e2ee/rpc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-JK-Session': session.sessionId,
          'X-JK-Sha256': cipherSha256,
        },
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify(envelope),
      });

      if (res.status === 401 && attempt === 0) {
        activeSession = null;
        continue;
      }

      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        throw new Error(`HTTP ${res.status}`);
      }

      const bodyJson = (await res.json()) as EncryptedEnvelope & {
        error?: string;
        code?: string;
      };

      if (bodyJson.cipher && bodyJson.iv && bodyJson.tag) {
        const headerSha = res.headers.get('x-jk-sha256');
        const unwrapped = await decryptPayload<{ ok?: boolean; data?: T; error?: string }>(
          session,
          bodyJson,
          headerSha
        );
        if (!res.ok || unwrapped.ok === false) {
          throw new Error(unwrapped.error || `RPC Error ${res.status}`);
        }
        return unwrapped.data as T;
      }

      if (!res.ok) {
        throw new Error(bodyJson.error || `HTTP ${res.status}`);
      }
      throw new Error('Unexpected plaintext response');
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw new Error('E2EE RPC failed after session renewal');
}

// --- Local Encrypted Storage Vault (AES-256-GCM obfuscated localStorage) ---

const VAULT_SEED_KEY = 'jksport_vault_seed_v2';

async function getLocalVaultAesKey(): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  let seedB64 = '';
  try {
    seedB64 = localStorage.getItem(VAULT_SEED_KEY) || '';
    if (!seedB64) {
      const rand = crypto.getRandomValues(new Uint8Array(32));
      seedB64 = bytesToBase64(rand);
      localStorage.setItem(VAULT_SEED_KEY, seedB64);
    }
  } catch {
    return null;
  }
  const seedBytes = base64ToBytes(seedB64);
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(seedBytes));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function saveEncryptedVaultItem(storageKey: string, value: unknown): Promise<void> {
  const json = JSON.stringify(value);
  try {
    const key = await getLocalVaultAesKey();
    if (!key) {
      localStorage.setItem(storageKey, json);
      return;
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(json);
    const enc = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: toArrayBuffer(iv) },
        key,
        toArrayBuffer(plain)
      )
    );
    const sha = await sha256HexBytes(enc);
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        v: 2,
        iv: bytesToBase64(iv),
        c: bytesToBase64(enc),
        s: sha,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export async function loadEncryptedVaultItem<T>(storageKey: string, fallback: T): Promise<T> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { v?: number; iv?: string; c?: string; s?: string };
    if (parsed && parsed.v === 2 && parsed.iv && parsed.c) {
      const key = await getLocalVaultAesKey();
      if (!key) return fallback;
      const enc = base64ToBytes(parsed.c);
      if (parsed.s) {
        const sha = await sha256HexBytes(enc);
        if (sha !== parsed.s) return fallback;
      }
      const iv = base64ToBytes(parsed.iv);
      const dec = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: toArrayBuffer(iv) },
        key,
        toArrayBuffer(enc)
      );
      return JSON.parse(new TextDecoder().decode(dec)) as T;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// --- SHA-256 Salted PIN Lock Helpers ---

export async function createPinLockRecord(pin: string): Promise<PinLockRecord> {
  const clean = pin.trim();
  const saltBytes =
    typeof crypto !== 'undefined'
      ? crypto.getRandomValues(new Uint8Array(16))
      : new Uint8Array([17, 42, 88, 129, 203, 55, 91, 14, 77, 19, 240, 118, 63, 188, 5, 99]);
  const saltHex = bytesToHex(saltBytes);
  const hashHex = await sha256HexText(`${saltHex}:JK_LOCK_V2:${clean}`);
  return { saltHex, hashHex, pinLength: clean.length };
}

export async function verifyPinLockRecord(pin: string, record: PinLockRecord): Promise<boolean> {
  const clean = pin.trim();
  const computed = await sha256HexText(`${record.saltHex}:JK_LOCK_V2:${clean}`);
  if (computed.length !== record.hashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ record.hashHex.charCodeAt(i);
  }
  return diff === 0;
}

// --- WebAuthn Platform Fingerprint / Biometric Passkey ---

const BIOMETRIC_CRED_KEY = 'jksport_bio_cred_id_v1';

export async function isBiometricPlatformAvailable(): Promise<boolean> {
  try {
    if (
      typeof window === 'undefined' ||
      typeof PublicKeyCredential === 'undefined' ||
      !navigator.credentials
    ) {
      return false;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getRegisteredBiometricCredId(): string | null {
  try {
    return localStorage.getItem(BIOMETRIC_CRED_KEY);
  } catch {
    return null;
  }
}

export function clearBiometricCredential(): void {
  try {
    localStorage.removeItem(BIOMETRIC_CRED_KEY);
  } catch {
    // ignore
  }
}

export async function registerBiometricCredential(): Promise<{ ok: boolean; error?: string }> {
  try {
    const supported = await isBiometricPlatformAvailable();
    if (!supported) {
      return {
        ok: false,
        error: 'Device fingerprint/passkey sensor unavailable in this browser frame. PIN lock is active.',
      };
    }

    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));

    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'JK Sport TV Security Vault' },
        user: {
          id: userId,
          name: 'jksport-vault-user',
          displayName: 'JK Sport TV User',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!cred) {
      return { ok: false, error: 'Fingerprint setup was cancelled.' };
    }

    const credIdB64 = bytesToBase64(new Uint8Array(cred.rawId));
    localStorage.setItem(BIOMETRIC_CRED_KEY, credIdB64);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Fingerprint registration blocked in preview';
    return {
      ok: false,
      error: msg.includes('NotAllowed') || msg.includes('SecurityError')
        ? 'Browser sandbox blocked hardware fingerprint; use PIN Vault here or full Fingerprint in Android APK.'
        : msg,
    };
  }
}

export async function verifyBiometricCredential(): Promise<{ ok: boolean; error?: string }> {
  try {
    const credIdB64 = getRegisteredBiometricCredId();
    if (!credIdB64) {
      return { ok: false, error: 'Fingerprint not enrolled yet.' };
    }
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const allowId = base64ToBytes(credIdB64);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ type: 'public-key', id: toArrayBuffer(allowId) }],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    return assertion ? { ok: true } : { ok: false, error: 'Fingerprint verification failed.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Fingerprint verification cancelled.',
    };
  }
}
