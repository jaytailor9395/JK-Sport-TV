import { type ChildProcess, spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

interface RelaySession {
  key: string;
  dir: string;
  proc: ChildProcess;
  lastAccessAt: number;
  readyPromise: Promise<void>;
  exited: boolean;
}

const RELAY_ROOT = path.join(os.tmpdir(), 'jksport-hls-relay');
const sessions = new Map<string, RelaySession>();
const MAX_ACTIVE_RELAYS = 4;
const IDLE_EVICT_MS = 35 * 1000;

try {
  fs.mkdirSync(RELAY_ROOT, { recursive: true });
} catch {
  // ignore
}

function cleanupSession(key: string) {
  const s = sessions.get(key);
  if (!s) return;
  sessions.delete(key);
  try {
    s.proc.kill('SIGKILL');
  } catch {
    // ignore
  }
  try {
    fs.rmSync(s.dir, { recursive: true, force: true });
  } catch {
    // ignore
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [k, s] of sessions.entries()) {
    if (s.exited || now - s.lastAccessAt > IDLE_EVICT_MS) {
      cleanupSession(k);
    }
  }
}, 8000).unref();

export function getRelaySessionKey(url: string, headers?: Record<string, string>): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ u: url, h: headers || {} }))
    .digest('hex')
    .slice(0, 24);
}

export async function ensureHlsRelaySession(params: {
  key: string;
  upstreamUrl: string;
  headers?: Record<string, string>;
}): Promise<RelaySession> {
  const existing = sessions.get(params.key);
  if (existing && !existing.exited && fs.existsSync(path.join(existing.dir, 'index.m3u8'))) {
    existing.lastAccessAt = Date.now();
    return existing;
  }
  if (existing) {
    cleanupSession(params.key);
  }

  // Enforce concurrent transcode cap cleanly by evicting oldest idle session
  while (sessions.size >= MAX_ACTIVE_RELAYS) {
    let oldestKey: string | null = null;
    let oldestTs = Infinity;
    for (const [k, s] of sessions.entries()) {
      if (s.lastAccessAt < oldestTs) {
        oldestTs = s.lastAccessAt;
        oldestKey = k;
      }
    }
    if (oldestKey) cleanupSession(oldestKey);
    else break;
  }

  const dir = path.join(RELAY_ROOT, `${params.key}-${Date.now()}`);
  fs.mkdirSync(dir, { recursive: true });
  const manifestPath = path.join(dir, 'index.m3u8');
  const segPattern = path.join(dir, 'seg_%05d.ts');

  const args: string[] = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-reconnect',
    '1',
    '-reconnect_streamed',
    '1',
    '-reconnect_delay_max',
    '3',
  ];

  const ua = params.headers?.['User-Agent'] || 'OTT Navigator/1.6.9.4 (Linux; Android 13)';
  args.push('-user_agent', ua);

  const extraLines: string[] = [];
  if (params.headers?.Referer) extraLines.push(`Referer: ${params.headers.Referer}`);
  if (params.headers?.Origin) extraLines.push(`Origin: ${params.headers.Origin}`);
  if (params.headers?.Cookie) extraLines.push(`Cookie: ${params.headers.Cookie}`);
  if (extraLines.length > 0) {
    args.push('-headers', extraLines.join('\r\n') + '\r\n');
  }

  args.push(
    '-i',
    params.upstreamUrl,
    '-map',
    '0:v:0?',
    '-map',
    '0:a:0?',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-tune',
    'zerolatency',
    '-profile:v',
    'main',
    '-pix_fmt',
    'yuv420p',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    '-g',
    '48',
    '-keyint_min',
    '48',
    '-sc_threshold',
    '0',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-ac',
    '2',
    '-ar',
    '48000',
    '-f',
    'hls',
    '-hls_time',
    '2',
    '-hls_list_size',
    '8',
    '-hls_flags',
    'delete_segments+independent_segments',
    '-hls_segment_filename',
    segPattern,
    manifestPath
  );

  const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const session: RelaySession = {
    key: params.key,
    dir,
    proc,
    lastAccessAt: Date.now(),
    exited: false,
    readyPromise: Promise.resolve(),
  };

  proc.on('exit', () => {
    session.exited = true;
  });
  proc.on('error', () => {
    session.exited = true;
  });

  session.readyPromise = new Promise<void>((resolve, reject) => {
    const startMs = Date.now();
    const check = () => {
      if (session.exited && !fs.existsSync(manifestPath)) {
        reject(new Error('Stream transcode exited before first segment'));
        return;
      }
      if (fs.existsSync(manifestPath)) {
        try {
          const content = fs.readFileSync(manifestPath, 'utf8');
          if (/seg_\d+\.ts/.test(content)) {
            resolve();
            return;
          }
        } catch {
          // continue waiting
        }
      }
      if (Date.now() - startMs > 16000) {
        cleanupSession(params.key);
        reject(new Error('Timed out starting stream relay'));
        return;
      }
      setTimeout(check, 180);
    };
    setTimeout(check, 200);
  });

  sessions.set(params.key, session);
  await session.readyPromise;
  return session;
}

export function touchRelayManifest(key: string, tokenForRoutes: string): string | null {
  const s = sessions.get(key);
  if (!s) return null;
  s.lastAccessAt = Date.now();
  const manifestPath = path.join(s.dir, 'index.m3u8');
  if (!fs.existsSync(manifestPath)) return null;
  const raw = fs.readFileSync(manifestPath, 'utf8');
  return raw.replace(/^(seg_\d+\.ts)$/gm, `/api/v2/t/${encodeURIComponent(tokenForRoutes)}/$1`);
}

export function getRelaySegmentPath(key: string, fileName: string): string | null {
  const s = sessions.get(key);
  if (!s) return null;
  if (!/^seg_\d{5}\.ts$/.test(fileName)) return null;
  s.lastAccessAt = Date.now();
  const full = path.join(s.dir, fileName);
  return fs.existsSync(full) ? full : null;
}
