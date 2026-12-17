import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;
const REVOKED_STORE_FILE = path.join(os.tmpdir(), 'jksport-revoked-sessions.json');

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

export interface DeviceFlowEntry {
  deviceCode: string;
  intervalSec: number;
  expiresAt: number;
}

export interface OAuthSessionEntry {
  id?: string;
  accessToken: string;
  login?: string;
  avatarUrl?: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthPendingStates?: Map<string, PendingStateEntry>;
  __oauthDeviceFlows?: Map<string, DeviceFlowEntry>;
  __oauthSessions?: Map<string, OAuthSessionEntry>;
  __oauthRevokedIds?: Set<string>;
};

const pendingStates = (globalStore.__oauthPendingStates ??= new Map());
const deviceFlows = (globalStore.__oauthDeviceFlows ??= new Map());
const sessions = (globalStore.__oauthSessions ??= new Map());
const revokedIds = (globalStore.__oauthRevokedIds ??= loadRevokedIds());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const DEVICE_COOKIE_NAME = 'oauth_device_flow';
export const SESSION_COOKIE_NAME = 'oauth_session';

function loadRevokedIds(): Set<string> {
  try {
    if (!fs.existsSync(REVOKED_STORE_FILE)) return new Set();
    const raw = JSON.parse(fs.readFileSync(REVOKED_STORE_FILE, 'utf8')) as unknown;
    if (Array.isArray(raw)) {
      return new Set(raw.filter((x): x is string => typeof x === 'string').slice(-1000));
    }
  } catch {
    // ignore corrupt temp cache
  }
  return new Set();
}

function persistRevokedIds(): void {
  try {
    const arr = Array.from(revokedIds).slice(-1000);
    fs.writeFileSync(REVOKED_STORE_FILE, JSON.stringify(arr), { mode: 0o600 });
  } catch {
    // ignore temp write failures
  }
}

function getSessionSealKey(): Buffer {
  const secret =
    process.env['GITHUB_CLIENT_SECRET']?.trim() ||
    process.env['APP_URL']?.trim() ||
    'jksport-local-dev-secret';
  return crypto
    .createHmac('sha256', secret)
    .update('jksport-oauth-session-seal-v1')
    .digest();
}

function sealSessionEntry(id: string, entry: OAuthSessionEntry): string {
  const key = getSessionSealKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const payload = JSON.stringify({
    id,
    t: entry.accessToken,
    l: entry.login || null,
    a: entry.avatarUrl || null,
    e: entry.expiresAt,
  });
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function unsealSessionEntry(token: string): OAuthSessionEntry | null {
  try {
    if (!token.startsWith('v1.')) return null;
    const parts = token.split('.');
    if (parts.length !== 4) return null;
    const iv = Buffer.from(parts[1], 'base64url');
    const tag = Buffer.from(parts[2], 'base64url');
    const encrypted = Buffer.from(parts[3], 'base64url');
    if (iv.length !== 12 || tag.length !== 16 || encrypted.length === 0) return null;

    const key = getSessionSealKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plain) as {
      id?: string;
      t?: string;
      l?: string | null;
      a?: string | null;
      e?: number;
    };
    if (!parsed.id || !parsed.t || !parsed.e || parsed.e <= Date.now()) return null;
    if (revokedIds.has(parsed.id)) return null;
    return {
      id: parsed.id,
      accessToken: parsed.t,
      login: parsed.l || undefined,
      avatarUrl: parsed.a || undefined,
      expiresAt: parsed.e,
    };
  } catch {
    return null;
  }
}

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  return Boolean(originHeader && originHeader === getExpectedOrigin());
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function saveSessionEntry(
  sessionId: string,
  accessToken: string,
  login?: string,
  avatarUrl?: string
): string {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  const entry: OAuthSessionEntry = {
    id: sessionId,
    accessToken,
    login,
    avatarUrl,
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions.set(sessionId, entry);
  return sealSessionEntry(sessionId, entry);
}

export function getSessionEntry(cookieToken: string | undefined): OAuthSessionEntry | null {
  if (!cookieToken) return null;

  if (cookieToken.startsWith('v1.')) {
    const unsealed = unsealSessionEntry(cookieToken);
    if (!unsealed) return null;
    if (unsealed.id) {
      sessions.set(unsealed.id, unsealed);
    }
    return unsealed;
  }

  if (revokedIds.has(cookieToken)) return null;
  const entry = sessions.get(cookieToken);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(cookieToken);
    return null;
  }
  return entry;
}

export function deleteSessionEntry(cookieToken: string | undefined): void {
  if (!cookieToken) return;
  if (cookieToken.startsWith('v1.')) {
    const unsealed = unsealSessionEntry(cookieToken);
    if (unsealed?.id) {
      revokedIds.add(unsealed.id);
      sessions.delete(unsealed.id);
      persistRevokedIds();
    }
    return;
  }
  revokedIds.add(cookieToken);
  sessions.delete(cookieToken);
  persistRevokedIds();
}

export function saveDeviceFlow(deviceCode: string, intervalSec: number, expiresInSec: number): string {
  const now = Date.now();
  for (const [k, v] of deviceFlows.entries()) {
    if (v.expiresAt <= now) deviceFlows.delete(k);
  }
  while (deviceFlows.size >= 500) {
    const oldest = deviceFlows.keys().next().value;
    if (!oldest) break;
    deviceFlows.delete(oldest);
  }
  const flowId = crypto.randomBytes(24).toString('hex');
  deviceFlows.set(flowId, {
    deviceCode,
    intervalSec: Math.max(5, intervalSec || 5),
    expiresAt: now + Math.min(Math.max(60, expiresInSec || 900), 1800) * 1000,
  });
  return flowId;
}

export function getDeviceFlow(flowId: string | undefined): DeviceFlowEntry | null {
  if (!flowId) return null;
  const entry = deviceFlows.get(flowId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    deviceFlows.delete(flowId);
    return null;
  }
  return entry;
}

export function deleteDeviceFlow(flowId: string | undefined): void {
  if (flowId) deviceFlows.delete(flowId);
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'GitHub connected successfully. This window will close automatically.'
    : 'GitHub connection failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>GitHub OAuth</title></head>
  <body style="background:#080B10;color:#F8FAFC;font-family:system-ui,sans-serif;padding:24px;text-align:center;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
