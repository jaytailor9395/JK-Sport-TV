import crypto from 'crypto';

// Ephemeral in-memory AES-256-GCM key for opaque stream & badge URL tokens (never written to disk/client)
const ENV_SECRET = process.env['JK_VAULT_SECRET']?.trim();
const VAULT_MASTER_KEY: Buffer = ENV_SECRET
  ? crypto.createHash('sha256').update(ENV_SECRET).digest()
  : crypto.randomBytes(32);

// Server ephemeral ECDH P-256 keypair for End-to-End Encrypted RPC sessions
const serverEcdhKeyPair = crypto.generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
  publicKeyEncoding: { type: 'spki', format: 'der' },
  privateKeyEncoding: { type: 'pkcs8', format: 'der' },
});

const serverPrivateKeyObj = crypto.createPrivateKey({
  key: serverEcdhKeyPair.privateKey,
  format: 'der',
  type: 'pkcs8',
});

export interface E2eeSession {
  id: string;
  aesKey: Buffer;
  createdAt: number;
  expiresAt: number;
  lastClientSeq: number;
  serverSeq: number;
  clientType: 'web' | 'android';
  certSha256?: string;
}

const e2eeSessions = new Map<string, E2eeSession>();
const MAX_SESSIONS = 2000;
const SESSION_TTL_MS = 30 * 60 * 1000;
const OPAQUE_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export function sha256Hex(input: Buffer | string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower === 'metadata.google.internal' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80:')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

export function isSafePublicHttpUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || isPrivateOrBlockedHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

const ALLOWED_PROXY_HEADERS: Record<string, string> = {
  'user-agent': 'User-Agent',
  referer: 'Referer',
  referrer: 'Referer',
  origin: 'Origin',
  cookie: 'Cookie',
  authorization: 'Authorization',
  'x-forwarded-for': 'X-Forwarded-For',
};

export function sanitizeProxyHeaders(
  headers?: Record<string, string>
): Record<string, string> | undefined {
  if (!headers) return undefined;
  const clean: Record<string, string> = {};
  for (const [rawKey, rawVal] of Object.entries(headers)) {
    const canonical = ALLOWED_PROXY_HEADERS[rawKey.trim().toLowerCase()];
    if (!canonical || typeof rawVal !== 'string') continue;
    const val = rawVal.replace(/[\r\n]+/g, ' ').trim().slice(0, 512);
    if (val) clean[canonical] = val;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

export type OpaqueTargetKind = 'hls' | 'dash' | 'stream' | 'img' | 'key';

export interface SealedDrmConfig {
  licenseType?: string;
  licenseKey?: string;
}

export function sealOpaqueTarget(
  targetUrl: string,
  kind: OpaqueTargetKind,
  ttlMs = OPAQUE_TOKEN_TTL_MS,
  headers?: Record<string, string>,
  drm?: SealedDrmConfig
): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_MASTER_KEY, iv);
  const cleanHeaders = kind === 'img' ? undefined : sanitizeProxyHeaders(headers);
  const payloadObj: {
    u: string;
    k: OpaqueTargetKind;
    exp: number;
    h?: Record<string, string>;
    d?: SealedDrmConfig;
  } = {
    u: targetUrl,
    k: kind,
    exp: Date.now() + ttlMs,
  };
  if (cleanHeaders) {
    payloadObj.h = cleanHeaders;
  }
  if (drm && (drm.licenseKey || drm.licenseType)) {
    payloadObj.d = {
      ...(drm.licenseType ? { licenseType: drm.licenseType.slice(0, 64) } : {}),
      ...(drm.licenseKey ? { licenseKey: drm.licenseKey.slice(0, 1024) } : {}),
    };
  }
  const payload = JSON.stringify(payloadObj);
  const enc = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64url');
}

export function unsealOpaqueTarget(
  token: string,
  expectedKind?: OpaqueTargetKind
): {
  url: string;
  kind: OpaqueTargetKind;
  headers?: Record<string, string>;
  drm?: SealedDrmConfig;
} | null {
  try {
    if (!token || token.length > 8192) return null;
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', VAULT_MASTER_KEY, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plain) as {
      u?: string;
      k?: OpaqueTargetKind;
      exp?: number;
      h?: Record<string, string>;
      d?: SealedDrmConfig;
    };
    if (!parsed.u || !parsed.k || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (expectedKind && parsed.k !== expectedKind) return null;
    if (parsed.k !== 'key' && !isSafePublicHttpUrl(parsed.u)) return null;
    const headers = sanitizeProxyHeaders(parsed.h);
    return {
      url: parsed.u,
      kind: parsed.k,
      ...(headers ? { headers } : {}),
      ...(parsed.d ? { drm: parsed.d } : {}),
    };
  } catch {
    return null;
  }
}

export function performE2eeHandshake(params: {
  clientPubKeySpkiB64: string;
  clientNonceB64: string;
  clientType?: string;
  certSha256?: string;
}): {
  sessionId: string;
  serverPubKeySpkiB64: string;
  serverNonceB64: string;
  proofSha256: string;
  expiresInSec: number;
} {
  // Prune expired sessions opportunistically
  const now = Date.now();
  if (e2eeSessions.size >= MAX_SESSIONS) {
    for (const [k, s] of e2eeSessions.entries()) {
      if (now > s.expiresAt) e2eeSessions.delete(k);
    }
    if (e2eeSessions.size >= MAX_SESSIONS) {
      const oldestKey = e2eeSessions.keys().next().value;
      if (oldestKey) e2eeSessions.delete(oldestKey);
    }
  }

  const clientPubDer = Buffer.from(params.clientPubKeySpkiB64, 'base64');
  const clientNonce = Buffer.from(params.clientNonceB64, 'base64');
  if (clientPubDer.length < 64 || clientPubDer.length > 512) {
    throw new Error('Invalid client public key');
  }
  if (clientNonce.length < 12 || clientNonce.length > 64) {
    throw new Error('Invalid client nonce');
  }

  const clientPublicKeyObj = crypto.createPublicKey({
    key: clientPubDer,
    format: 'der',
    type: 'spki',
  });

  const sharedSecret = crypto.diffieHellman({
    privateKey: serverPrivateKeyObj,
    publicKey: clientPublicKeyObj,
  });

  const serverNonce = crypto.randomBytes(16);
  const salt = Buffer.concat([clientNonce, serverNonce]);
  const derivedKeyBuf = Buffer.from(
    crypto.hkdfSync('sha256', sharedSecret, salt, Buffer.from('JKSPORT_E2EE_V2', 'utf8'), 32)
  );

  const sessionId = crypto.randomBytes(24).toString('base64url');
  const session: E2eeSession = {
    id: sessionId,
    aesKey: derivedKeyBuf,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
    lastClientSeq: 0,
    serverSeq: 0,
    clientType: params.clientType === 'android' ? 'android' : 'web',
    certSha256: params.certSha256,
  };
  e2eeSessions.set(sessionId, session);

  const proofSha256 = sha256Hex(
    Buffer.concat([derivedKeyBuf, clientNonce, serverNonce, Buffer.from(sessionId, 'utf8')])
  );

  return {
    sessionId,
    serverPubKeySpkiB64: (serverEcdhKeyPair.publicKey as Buffer).toString('base64'),
    serverNonceB64: serverNonce.toString('base64'),
    proofSha256,
    expiresInSec: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export function getE2eeSession(sessionId: string | undefined): E2eeSession | null {
  if (!sessionId) return null;
  const s = e2eeSessions.get(sessionId);
  if (!s) return null;
  if (Date.now() > s.expiresAt) {
    e2eeSessions.delete(sessionId);
    return null;
  }
  return s;
}

export function decryptE2eeEnvelope<T = unknown>(
  session: E2eeSession,
  envelope: { iv: string; tag: string; cipher: string; ts: number; seq: number },
  headerSha256?: string
): T {
  const { iv, tag, cipher, ts, seq } = envelope;
  if (!iv || !tag || !cipher || typeof ts !== 'number' || typeof seq !== 'number') {
    throw new Error('Malformed encrypted envelope');
  }
  if (Math.abs(Date.now() - ts) > 5 * 60 * 1000) {
    throw new Error('Encrypted packet expired');
  }
  if (seq <= session.lastClientSeq) {
    throw new Error('Replay detected');
  }

  const cipherBuf = Buffer.from(cipher, 'base64');
  if (headerSha256 && headerSha256.toLowerCase() !== sha256Hex(cipherBuf)) {
    throw new Error('SHA-256 integrity mismatch');
  }

  const ivBuf = Buffer.from(iv, 'base64');
  const tagBuf = Buffer.from(tag, 'base64');
  const aad = Buffer.from(`${session.id}:${seq}:${ts}`, 'utf8');

  const decipher = crypto.createDecipheriv('aes-256-gcm', session.aesKey, ivBuf);
  decipher.setAAD(aad);
  decipher.setAuthTag(tagBuf);

  const plainBuf = Buffer.concat([decipher.update(cipherBuf), decipher.final()]);
  session.lastClientSeq = seq;
  return JSON.parse(plainBuf.toString('utf8')) as T;
}

export function encryptE2eeEnvelope(
  session: E2eeSession,
  payload: unknown
): {
  iv: string;
  tag: string;
  cipher: string;
  sha256: string;
  seq: number;
  ts: number;
} {
  session.serverSeq += 1;
  const seq = session.serverSeq;
  const ts = Date.now();
  const ivBuf = crypto.randomBytes(12);
  const aad = Buffer.from(`${session.id}:${seq}:${ts}`, 'utf8');

  const cipher = crypto.createCipheriv('aes-256-gcm', session.aesKey, ivBuf);
  cipher.setAAD(aad);

  const plainBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  const encBuf = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
  const tagBuf = cipher.getAuthTag();
  const sha256 = sha256Hex(encBuf);

  return {
    iv: ivBuf.toString('base64'),
    tag: tagBuf.toString('base64'),
    cipher: encBuf.toString('base64'),
    sha256,
    seq,
    ts,
  };
}
