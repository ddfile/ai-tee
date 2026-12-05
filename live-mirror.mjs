import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rename, rmdir, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const outboxName = 'DDNet-live';
const readJson = async path => {
  try {
    if ((await stat(path)).size > 16384) return null;
    return JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/u, ''));
  } catch { return null; }
};

function inside(root, path) {
  const delta = relative(root, path);
  return delta === '' || (!isAbsolute(delta) && delta !== '..' && !delta.startsWith('..\\') && !delta.startsWith('../'));
}

async function checkedFolder(path, restricted) {
  if (typeof path !== 'string' || !isAbsolute(path)) throw Error('folderInvalid');
  const requested = resolve(path);
  if (restricted.some(root => inside(root, requested))) throw Error('folderRestricted');
  // Resolve the parent before creating an outbox, including Windows junctions.
  const parent = await realpath(dirname(requested));
  const folder = join(parent, basename(requested));
  if (restricted.some(root => inside(root, folder))) throw Error('folderRestricted');
  const existing = await realpath(folder).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (existing && restricted.some(root => inside(root, existing))) throw Error('folderRestricted');
  return existing ?? folder;
}

export function createLiveMirror({ documents, appData, settingsPath, script,
  executable = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
  restrictedFolders = [], notify = () => {}, interval = 1200,
}) {
  const restricted = [appData, ...restrictedFolders].filter(Boolean).map(p => resolve(p));
  let folder = join(documents, outboxName);
  let source = '';
  let run;
  let operation = false;
  let startup;
  let state = { phase: 'idle', file: '', bytes: 0, error: '' };
  const snapshot = () => ({ ...state, folder, source });
  const publish = next => {
    const previous = JSON.stringify(snapshot());
    state = { ...state, ...next };
    if (JSON.stringify(snapshot()) !== previous) notify(snapshot());
  };

  async function settingsChoice(nextFolder, nextSource) {
    if (run || operation) return snapshot();
    operation = true;
    try {
      const destination = await checkedFolder(nextFolder, restricted);
      if (nextSource && (inside(nextSource, destination) || inside(destination, nextSource))) throw Error('folderOverlap');
      await writeFile(settingsPath + '.tmp', JSON.stringify({ folder: destination, source: nextSource }), 'utf8');
      await rename(settingsPath + '.tmp', settingsPath);
      folder = destination;
      source = nextSource;
      state = { phase: 'idle', file: '', bytes: 0, error: '' };
      notify(snapshot());
    } catch (error) {
      const code = ['folderRestricted', 'folderOverlap'].includes(error.message) ? error.message : 'folderInvalid';
      publish({ phase: 'error', error: code });
    } finally { operation = false; }
    return snapshot();
  }

  async function status(instance) {
    if (run !== instance || instance.stopping || instance.reading) return;
    instance.reading = true;
    try {
      const activity = await readJson(join(folder, 'mirror-status.json'));
      if (run !== instance || instance.stopping) return;
      const age = Date.now() - Number(activity?.updatedAt);
      if (activity?.version !== 1 || activity.sessionId !== instance.id || !(age >= -5000 && age <= 15000)) {
        if (Date.now() - instance.started > 18000) publish({ phase: 'waiting', error: 'heartbeatDelayed' });
        return;
      }
      const file = await stat(join(folder, 'live.demo')).catch(() => null);
      let meta = '';
      try {
        const path = join(folder, 'live.txt');
        if ((await stat(path)).size <= 16384) meta = await readFile(path, 'utf8');
      } catch {}
      if (run !== instance || instance.stopping) return;
      const name = /^name=([^\r\n]+)$/mu.exec(meta)?.[1]?.trim().slice(0, 180) || '';
      const bytes = file?.size || 0;
      const recordedAt = Date.parse(/^mtime=([^\r\n]+)$/mu.exec(meta)?.[1] || '');
      const fresh = Number.isFinite(recordedAt) && Date.now() - recordedAt < 120000;
      publish({ phase: bytes >= 256 && fresh ? 'ready' : 'waiting', file: name, bytes, error: '' });
    } finally { instance.reading = false; }
  }

  return {
    snapshot,
    async restore() {
      const saved = await readJson(settingsPath);
      if (saved?.folder) {
        try {
          folder = await checkedFolder(saved.folder, restricted);
          if (typeof saved.source === 'string' && isAbsolute(saved.source)) source = saved.source;
        } catch {}
      }
      return snapshot();
    },
    setFolder(path) {
      const candidate = basename(path).toLowerCase() === outboxName.toLowerCase() ? path : join(path, outboxName);
      return settingsChoice(candidate, source);
    },
    async setSource(path) {
      if (!path) return settingsChoice(folder, '');
      try {
        const resolved = await realpath(path);
        if (!(await stat(resolved)).isDirectory()) throw Error('not_directory');
        return await settingsChoice(folder, resolved);
      } catch {
        publish({ phase: 'error', error: 'sourceMissing' });
        return snapshot();
      }
    },
    async start() {
      if (run || operation) return snapshot();
      operation = true;
      let settleStartup;
      startup = new Promise(resolveStartup => { settleStartup = resolveStartup; });
      let control;
      publish({ phase: 'starting', file: '', bytes: 0, error: '' });
      try {
        folder = await checkedFolder(folder, restricted);
        const candidateSources = source ? [source] : [
          join(appData, 'DDNet', 'demos', 'auto'),
          join(appData, 'Teeworlds', 'demos', 'auto'),
          join(appData, 'teeworlds', 'demos', 'auto'),
        ];
        const sources = await Promise.all(candidateSources.map(path => realpath(path).catch(() => '')));
        if (!sources.some(Boolean)) throw Error('sourceMissing');
        if (sources.some(path => path && (inside(folder, path) || inside(path, folder)))) throw Error('folderOverlap');
        await mkdir(folder, { recursive: true });
        control = await mkdtemp(join(tmpdir(), 'ddfile-live-'));
        const stopFile = join(control, 'stop');
        const id = randomUUID();
        const child = spawn(executable, [
          '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
          '-File', script, '-DestDir', folder, '-StopFile', stopFile,
          '-LauncherPid', String(process.pid), '-SessionId', id,
          ...(source ? ['-SourceRoot', source] : []),
        ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

        const instance = run = { id, child, stopFile, started: Date.now(), stopping: false };
        let errorText = '';
        child.stdout.resume();
        child.stderr.on('data', chunk => { errorText = (errorText + chunk).slice(-6000); });
        child.on('error', () => {});
        instance.done = new Promise(resolveDone => {
          child.once('close', code => {
            clearInterval(instance.timer);
            if (run === instance) {
              run = undefined;
              const error = instance.stopping && code === 0 ? '' :
                /mirror\.lock|sharing violation/iu.test(errorText) ? 'folderInUse' : 'helperFailed';
              publish({ phase: error ? 'error' : 'idle', file: '', bytes: 0, error });
            }
            void unlink(stopFile).catch(() => {}).then(() => rmdir(control).catch(() => {})).finally(resolveDone);
          });
        });
        instance.timer = setInterval(() => void status(instance), interval);
        void status(instance);
      } catch (error) {
        if (control) await rmdir(control).catch(() => {});
        const code = ['folderRestricted', 'folderOverlap', 'sourceMissing'].includes(error.message) ? error.message : 'helperFailed';
        publish({ phase: 'error', error: code });
      } finally {
        operation = false;
        startup = undefined;
        settleStartup();
      }
      return snapshot();
    },
    async prepareFolder() {
      try {
        const path = await checkedFolder(folder, restricted);
        await mkdir(path, { recursive: true });
        return path;
      } catch {
        publish({ phase: 'error', error: 'folderInvalid' });
        return '';
      }
    },
    async hasOpenBroadcast() {
      if (!run) return false;
      const marker = await readJson(join(folder, 'live-session.json'));
      if (marker?.status === 'recording') {
        return Date.now() - Date.parse(marker.startedAt) <= 3.25 * 3600000;
      }
      return marker?.status === 'finalizing' && Date.now() - Date.parse(marker.stoppedAt) <= 15 * 60000;
    },
    async stop() {
      await startup;
      const instance = run;
      if (!instance) return snapshot();
      if (!instance.stopping) {
        await writeFile(instance.stopFile, '');
        if (run === instance) {
          instance.stopping = true;
          publish({ phase: 'stopping', error: '' });
        }
      }
      await instance.done;
      return snapshot();
    },
  };
}
