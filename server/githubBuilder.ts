import fs from 'node:fs';
import path from 'node:path';

export interface ValidatedRepo {
  owner: string;
  repo: string;
  fullName: string;
}

export function validateRepoSlug(raw: string | undefined): ValidatedRepo | null {
  const cleaned = (raw || 'jaytailor9395/JK-Sport-TV').trim();
  const match = /^([A-Za-z0-9_.-]{1,60})\/([A-Za-z0-9_.-]{1,100})$/.exec(cleaned);
  if (!match) return null;
  const owner = match[1];
  const repo = match[2];
  if (owner === '.' || owner === '..' || repo === '.' || repo === '..') return null;
  return { owner, repo, fullName: `${owner}/${repo}` };
}

interface RepoFileItem {
  repoPath: string;
  contentBase64: string;
}

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dev-dist',
  'build',
  '.gradle',
]);

const SKIP_FILES = new Set(['.env', '.env.local', '.DS_Store']);

export function collectRepoFilesForPush(rootDir: string): RepoFileItem[] {
  const resolvedRoot = path.resolve(rootDir);
  const collected: RepoFileItem[] = [];

  const pushFileIfValid = (relPath: string) => {
    const normalizedRel = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const absPath = path.resolve(resolvedRoot, normalizedRel);
    if (!absPath.startsWith(resolvedRoot + path.sep)) return;
    if (!fs.existsSync(absPath)) return;
    const stat = fs.statSync(absPath);
    if (!stat.isFile()) return;
    if (SKIP_FILES.has(path.basename(absPath))) return;
    collected.push({
      repoPath: normalizedRel,
      contentBase64: fs.readFileSync(absPath).toString('base64'),
    });
  };

  const walkDir = (dirRel: string) => {
    const absDir = path.resolve(resolvedRoot, dirRel);
    if (!absDir.startsWith(resolvedRoot + path.sep)) return;
    if (!fs.existsSync(absDir)) return;
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name) || SKIP_FILES.has(entry.name)) continue;
      if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
      const childRel = path.posix.join(dirRel.replace(/\\/g, '/'), entry.name);
      if (entry.isDirectory()) {
        walkDir(childRel);
      } else if (entry.isFile()) {
        pushFileIfValid(childRel);
      }
    }
  };

  for (const dir of ['android-kotlin', '.github', 'apk', 'src', 'server', 'public']) {
    walkDir(dir);
  }

  for (const rootFile of [
    '.env.example',
    '.gitignore',
    'CHANGELOG.md',
    'README.md',
    'index.html',
    'metadata.json',
    'package.json',
    'server.ts',
    'tsconfig.json',
    'vite.config.ts',
  ]) {
    pushFileIfValid(rootFile);
  }

  return collected;
}

function buildGhHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': 'JKSportTV-Builder/2.0',
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function ghJson<T>(
  url: string,
  token: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...buildGhHeaders(token),
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let parsed = {} as T;
  try {
    parsed = text ? (JSON.parse(text) as T) : ({} as T);
  } catch {
    parsed = { message: text } as unknown as T;
  }
  return { ok: res.ok, status: res.status, data: parsed };
}

function formatGitHubTokenError(rawMessage: string | undefined, fallback: string): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();
  if (
    lower.includes('resource not accessible by personal access token') ||
    lower.includes('refusing to allow') ||
    lower.includes('workflow') && lower.includes('scope')
  ) {
    return 'Token does not have write permission (Fine-Grained token missing Contents/Workflows Write, or missing "workflow" scope). Tap "Switch Token" and paste a Classic token (ghp_...) with "repo" + "workflow" ticked.';
  }
  return msg || fallback;
}

export async function pushProjectAndStartApkBuild(params: {
  token: string;
  owner: string;
  repo: string;
  rootDir: string;
  commitMessage?: string;
}): Promise<{
  repo: string;
  branch: string;
  commitSha: string;
  filesPushed: number;
  workflowTriggered: boolean;
}> {
  const { token, owner, repo, rootDir } = params;
  const fullName = `${owner}/${repo}`;

  // 1. Identify authenticated GitHub account
  const userRes = await ghJson<{ login?: string; message?: string }>(
    'https://api.github.com/user',
    token
  );
  if (!userRes.ok || !userRes.data.login) {
    throw new Error('GitHub session expired. Please reconnect GitHub.');
  }
  const currentLogin = userRes.data.login;

  // 2. Look up or create target repository
  let defaultBranch = 'main';
  const repoRes = await ghJson<{
    default_branch?: string;
    permissions?: { push?: boolean; admin?: boolean; pull?: boolean };
    message?: string;
  }>(`https://api.github.com/repos/${fullName}`, token);

  if (repoRes.status === 404) {
    if (owner.toLowerCase() !== currentLogin.toLowerCase()) {
      throw new Error(`Repository ${fullName} does not exist or is not owned by ${currentLogin}.`);
    }
    const createRes = await ghJson<{ default_branch?: string; message?: string }>(
      'https://api.github.com/user/repos',
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          name: repo,
          description: 'JK Sport TV — Pure Native Kotlin Pro Android App',
          private: false,
          auto_init: true,
        }),
      }
    );
    if (!createRes.ok) {
      throw new Error(formatGitHubTokenError(createRes.data.message, 'Failed to create GitHub repository.'));
    }
    defaultBranch = createRes.data.default_branch || 'main';
    await new Promise((r) => setTimeout(r, 1400));
  } else if (!repoRes.ok) {
    throw new Error(formatGitHubTokenError(repoRes.data.message, 'Unable to access target GitHub repository.'));
  } else {
    if (repoRes.data.permissions && repoRes.data.permissions.push === false) {
      throw new Error(
        `GitHub token only has read access to ${fullName}. Tap "Switch Token" and create a Classic token (ghp_...) with "repo" + "workflow" ticked.`
      );
    }
    defaultBranch = repoRes.data.default_branch || 'main';
  }

  // 3. Resolve HEAD ref (bootstrap README if brand-new empty repo)
  let refRes = await ghJson<{ object?: { sha?: string }; message?: string }>(
    `https://api.github.com/repos/${fullName}/git/ref/heads/${encodeURIComponent(defaultBranch)}`,
    token
  );
  if (!refRes.ok || !refRes.data.object?.sha) {
    const initReadme = path.join(rootDir, 'README.md');
    const readmeB64 = fs.existsSync(initReadme)
      ? fs.readFileSync(initReadme).toString('base64')
      : Buffer.from('# JK Sport TV\n', 'utf8').toString('base64');
    const bootRes = await ghJson<{ message?: string }>(
      `https://api.github.com/repos/${fullName}/contents/README.md`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({
          message: 'chore: initialize repository',
          content: readmeB64,
          branch: defaultBranch,
        }),
      }
    );
    if (!bootRes.ok) {
      throw new Error(bootRes.data.message || 'Failed to initialize empty repository branch.');
    }
    refRes = await ghJson<{ object?: { sha?: string }; message?: string }>(
      `https://api.github.com/repos/${fullName}/git/ref/heads/${encodeURIComponent(defaultBranch)}`,
      token
    );
  }

  const baseCommitSha = refRes.data.object?.sha;
  if (!baseCommitSha) {
    throw new Error('Could not resolve branch HEAD commit.');
  }

  // 4. Collect project files and upload Git blobs in controlled batches
  const files = collectRepoFilesForPush(rootDir);
  if (files.length === 0) {
    throw new Error('No project files found to push.');
  }

  const treeEntries: Array<{ path: string; mode: string; type: string; sha: string }> = [];
  const batchSize = 6;
  for (let i = 0; i < files.length; i += batchSize) {
    const slice = files.slice(i, i + batchSize);
    const created = await Promise.all(
      slice.map(async (f) => {
        const blobRes = await ghJson<{ sha?: string; message?: string }>(
          `https://api.github.com/repos/${fullName}/git/blobs`,
          token,
          {
            method: 'POST',
            body: JSON.stringify({
              content: f.contentBase64,
              encoding: 'base64',
            }),
          }
        );
        if (!blobRes.ok || !blobRes.data.sha) {
          throw new Error(
            formatGitHubTokenError(blobRes.data.message, `Failed to upload ${f.repoPath}`)
          );
        }
        return {
          path: f.repoPath,
          mode: '100644',
          type: 'blob',
          sha: blobRes.data.sha,
        };
      })
    );
    treeEntries.push(...created);
  }

  // Preserve previously built APK binaries/release notes in remote apk/ if not overwritten locally
  const pushedPaths = new Set(treeEntries.map((entry) => entry.path));
  try {
    const existingApkRes = await ghJson<
      Array<{ name?: string; path?: string; sha?: string; type?: string }>
    >(
      `https://api.github.com/repos/${fullName}/contents/apk?ref=${encodeURIComponent(defaultBranch)}`,
      token
    );
    if (existingApkRes.ok && Array.isArray(existingApkRes.data)) {
      for (const item of existingApkRes.data) {
        if (
          item.type === 'file' &&
          item.path &&
          item.sha &&
          !pushedPaths.has(item.path) &&
          (item.path.endsWith('.apk') || item.path === 'apk/RELEASE_NOTES.md')
        ) {
          treeEntries.push({
            path: item.path,
            mode: '100644',
            type: 'blob',
            sha: item.sha,
          });
        }
      }
    }
  } catch {
    // apk/ may not exist yet on first push
  }

  // 5. Create clean root tree (omitting base_tree cleans out stale legacy workflows/Capacitor files) + commit + fast-forward branch ref
  const treeRes = await ghJson<{ sha?: string; message?: string }>(
    `https://api.github.com/repos/${fullName}/git/trees`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        tree: treeEntries,
      }),
    }
  );
  if (!treeRes.ok || !treeRes.data.sha) {
    throw new Error(
      formatGitHubTokenError(
        treeRes.data.message,
        'Failed to create Git tree (ensure GitHub token has repo + workflow permissions).'
      )
    );
  }

  const newCommitRes = await ghJson<{ sha?: string; message?: string }>(
    `https://api.github.com/repos/${fullName}/git/commits`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        message: params.commitMessage || 'feat: JK Sport TV Native Kotlin v2.0 Pro Release',
        tree: treeRes.data.sha,
        parents: [baseCommitSha],
      }),
    }
  );
  if (!newCommitRes.ok || !newCommitRes.data.sha) {
    throw new Error(formatGitHubTokenError(newCommitRes.data.message, 'Failed to create commit.'));
  }

  const patchRes = await ghJson<{ message?: string }>(
    `https://api.github.com/repos/${fullName}/git/refs/heads/${encodeURIComponent(defaultBranch)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({
        sha: newCommitRes.data.sha,
        force: false,
      }),
    }
  );
  if (!patchRes.ok) {
    throw new Error(
      formatGitHubTokenError(
        patchRes.data.message,
        'Push rejected on branch ref. Tap "Switch Token" and connect a Classic token (ghp_...) with repo + workflow permissions.'
      )
    );
  }

  // On push to main/master, GitHub Actions workflow runs automatically.
  // If defaultBranch is non-standard, dispatch workflow explicitly as backup.
  let workflowTriggered = defaultBranch === 'main' || defaultBranch === 'master';
  if (!workflowTriggered) {
    const dispatchRes = await ghJson<{ message?: string }>(
      `https://api.github.com/repos/${fullName}/actions/workflows/build-kotlin-apk.yml/dispatches`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ ref: defaultBranch }),
      }
    );
    workflowTriggered = dispatchRes.ok || dispatchRes.status === 204;
  }

  return {
    repo: fullName,
    branch: defaultBranch,
    commitSha: newCommitRes.data.sha,
    filesPushed: treeEntries.length,
    workflowTriggered,
  };
}

export async function triggerWorkflowRebuild(params: {
  token: string;
  owner: string;
  repo: string;
}): Promise<{ repo: string; branch: string }> {
  const fullName = `${params.owner}/${params.repo}`;
  const repoRes = await ghJson<{ default_branch?: string; message?: string }>(
    `https://api.github.com/repos/${fullName}`,
    params.token
  );
  if (!repoRes.ok) {
    throw new Error(repoRes.data.message || 'Unable to access repository');
  }
  const branch = repoRes.data.default_branch || 'main';
  const dispatchRes = await ghJson<{ message?: string }>(
    `https://api.github.com/repos/${fullName}/actions/workflows/build-kotlin-apk.yml/dispatches`,
    params.token,
    {
      method: 'POST',
      body: JSON.stringify({ ref: branch }),
    }
  );
  if (!dispatchRes.ok && dispatchRes.status !== 204) {
    throw new Error(
      dispatchRes.data.message || 'Failed to start APK build workflow. Push project first.'
    );
  }
  return { repo: fullName, branch };
}

export async function fetchGitHubReleaseStatus(params: {
  owner: string;
  repo: string;
  token?: string;
}) {
  const fullName = `${params.owner}/${params.repo}`;
  const headers = buildGhHeaders(params.token);

  const [relRes, kotlinRunsRes, apkFileRes] = await Promise.allSettled([
    fetch(`https://api.github.com/repos/${fullName}/releases?per_page=1`, { headers }),
    fetch(
      `https://api.github.com/repos/${fullName}/actions/workflows/build-kotlin-apk.yml/runs?per_page=1`,
      { headers }
    ),
    fetch(`https://api.github.com/repos/${fullName}/contents/apk/JK-Sport-TV-latest.apk`, {
      headers,
    }),
  ]);

  let latestRelease: {
    tagName: string;
    name: string;
    publishedAt: string;
    apkName: string | null;
    apkAssetId: number | null;
    apkSizeBytes: number | null;
  } | null = null;

  if (relRes.status === 'fulfilled' && relRes.value.ok) {
    const list = (await relRes.value.json()) as Array<{
      tag_name?: string;
      name?: string;
      published_at?: string;
      assets?: Array<{ id?: number; name?: string; size?: number }>;
    }>;
    const first = Array.isArray(list) ? list[0] : undefined;
    if (first) {
      const apkAsset = first.assets?.find((a) => (a.name || '').endsWith('.apk'));
      latestRelease = {
        tagName: first.tag_name || '',
        name: first.name || first.tag_name || 'Release',
        publishedAt: first.published_at || '',
        apkName: apkAsset?.name || null,
        apkAssetId: apkAsset?.id || null,
        apkSizeBytes: apkAsset?.size || null,
      };
    }
  }

  let latestRun: {
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
    updatedAt: string;
    currentStep: string | null;
    stepsCompleted: number;
    stepsTotal: number;
  } | null = null;

  let run: {
    id?: number;
    name?: string;
    path?: string;
    status?: string;
    conclusion?: string | null;
    updated_at?: string;
  } | undefined;

  if (kotlinRunsRes.status === 'fulfilled' && kotlinRunsRes.value.ok) {
    const data = (await kotlinRunsRes.value.json()) as {
      workflow_runs?: Array<typeof run>;
    };
    run = data.workflow_runs?.[0];
  } else {
    try {
      const allRunsRes = await fetch(
        `https://api.github.com/repos/${fullName}/actions/runs?per_page=8`,
        { headers }
      );
      if (allRunsRes.ok) {
        const allData = (await allRunsRes.json()) as {
          workflow_runs?: Array<NonNullable<typeof run>>;
        };
        run =
          allData.workflow_runs?.find((r) => r.path?.endsWith('build-kotlin-apk.yml')) ||
          allData.workflow_runs?.[0];
      }
    } catch {
      // ignore fallback error
    }
  }

  if (run?.id) {
      let currentStep: string | null = null;
      let stepsCompleted = 0;
      let stepsTotal = 0;

      try {
        const jobsRes = await fetch(
          `https://api.github.com/repos/${fullName}/actions/runs/${run.id}/jobs`,
          { headers }
        );
        if (jobsRes.ok) {
          const jobsJson = (await jobsRes.json()) as {
            jobs?: Array<{
              steps?: Array<{ name?: string; status?: string; conclusion?: string | null }>;
            }>;
          };
          const steps = jobsJson.jobs?.[0]?.steps || [];
          stepsTotal = steps.length;
          stepsCompleted = steps.filter((s) => s.status === 'completed').length;
          const active = steps.find((s) => s.status === 'in_progress');
          currentStep = active?.name || steps[steps.length - 1]?.name || null;
        }
      } catch {
        // ignore step fetch error
      }

      latestRun = {
        id: run.id,
        name: run.name || 'Build APK',
        status: run.status || 'unknown',
        conclusion: run.conclusion ?? null,
        updatedAt: run.updated_at || '',
        currentStep,
      stepsCompleted,
      stepsTotal,
    };
  }

  const hasApkInRepo = apkFileRes.status === 'fulfilled' && apkFileRes.value.ok;

  return {
    repo: fullName,
    latestRelease,
    latestRun,
    hasApkInRepo,
  };
}

const ALLOWED_APK_DOWNLOAD_HOSTS = new Set([
  'api.github.com',
  'github.com',
  'raw.githubusercontent.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

export function isAllowedGitHubDownloadUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_APK_DOWNLOAD_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}
