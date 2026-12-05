import { randomUUID } from 'node:crypto';
import { open, readFile, readdir, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { LIVE_WINDOW_MAX_BYTES, trimDemoToLiveWindow } from './live-demo-window.js';

const minDemo = 256;
const maxPart = 80 * 1024 * 1024;
const maxRecording = 512 * 1024 * 1024;
const leaseErrors = ['no_slot', 'not_holder', 'session_expired', 'idle_stopped'];
const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;

async function jsonFile(path) {
  try {
    if ((await stat(path)).size > 16384) return null;
    return JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/u, ''));
  } catch { return null; }
}

async function saveJson(path, value) {
  await writeFile(path + '.tmp', JSON.stringify(value), { mode: 0o600 });
  await rename(path + '.tmp', path);
}

async function demoBytes(path, maxBytes) {
  const handle = await open(path, 'r');
  try {
    const { size } = await handle.stat();
    if (size < minDemo || size > maxBytes) throw Error('recording_size');
    const bytes = Buffer.allocUnsafe(size);
    const { bytesRead } = await handle.read(bytes, 0, size, 0);
    if (bytesRead !== size || bytes.subarray(0, 6).toString('ascii') !== 'TWDEMO') throw Error('waiting_recording');
    return bytes;
  } finally { await handle.close(); }
}

function recordingMap(name) {
  return String(name || '').replace(/_\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d.*\.demo$/iu, '').replace(/\.demo$/iu, '');
}

export function createLivePublisher({ mirror, getAccess, recoveryPath, notify = () => {},
  endpoint = 'https://ddfile.tw/api/live/', fetcher = fetch, interval = 20500, retryDelay = 15000,
}) {
  let state = { phase: 'idle', error: '', map: '', parts: null, test: false, players: [] };
  let grant, expiresAt = 0, record, job, tickJob, timer;
  let lastSize = 0, lastFile = '', lastContact = 0;
  let retryTimer, recoveryAttempts = 0, shuttingDown = false;
  const snapshot = () => state;
  const update = value => { state = { ...state, ...value }; notify(state); return state; };
  const access = async (fresh = false) => {
    if (!grant || fresh || Date.now() >= expiresAt) {
      grant = await getAccess();
      expiresAt = Date.now() + Math.max(0, Number(grant.expiresIn) - 60) * 1000;
    }
    if (record && record.userId !== grant.userId) throw Error('different_account');
    return grant;
  };

  async function post(action, body, fresh = false) {
    const { ticket } = await access(fresh);
    const headers = { 'x-ddfile-live-ticket': ticket, 'x-ddfile-live-replay': record.id };
    if (body && !(body instanceof FormData)) {
      headers['content-type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const response = await fetcher(new URL(action, endpoint), {
      method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(action.startsWith('replay-') ? 60000 : 25000),
    });
    // JSON bodies can be retried directly; a handled FormData body is reusable.
    if (response.status === 401 && !fresh) return post(action, typeof body === 'string' ? JSON.parse(body) : body, true);
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data, status: response.status, retryAfter: Number(response.headers.get('retry-after') || 0) };
  }

  function exclusive(fn) {
    if (job) return job;
    job = Promise.resolve().then(fn).finally(() => { job = null; });
    return job;
  }

  async function persist() {
    await saveJson(recoveryPath, record);
  }

  async function clear() {
    await unlink(recoveryPath).catch(error => { if (error.code !== 'ENOENT') throw error; });
    record = null;
  }

  async function marker(status) {
    const path = join(record.folder, 'live-session.json');
    const previous = await jsonFile(path);
    if (previous?.replayId !== record.id && previous?.status === 'recording' &&
        Date.now() - Date.parse(previous.startedAt) < 4 * 3600000) throw Error('folderInUse');
    await saveJson(path, {
      version: 1, replayId: record.id, status, startedAt: record.startedAt,
      stoppedAt: record.stoppedAt, test: record.test,
    });
  }

  async function replayParts() {
    const folder = join(record.folder, 'replay-queue', record.id);
    const real = await realpath(folder).catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    if (!real) return;
    if (resolve(real).toLowerCase() !== resolve(folder).toLowerCase()) throw Error('folderInvalid');
    const files = (await readdir(folder, { withFileTypes: true })).filter(file => file.isFile() && file.name.endsWith('.demo.json'));
    const entries = [];
    for (const entry of files) {
      const path = join(folder, entry.name);
      const meta = await jsonFile(path);
      if (meta?.replayId === record.id && meta.fileName + '.json' === entry.name) entries.push({ meta, path });
    }
    entries.sort((a, b) => Date.parse(a.meta.startedAt) - Date.parse(b.meta.startedAt));
    for (const [index, { meta, path }] of entries.entries()) {
      const startedAt = Date.parse(meta.startedAt);
      const seconds = Math.floor((Date.parse(meta.endedAt) - startedAt) / 1000);
      if (meta.status === 'uploaded' || !(seconds >= 60) || index > 99) continue;
      const file = join(folder, basename(meta.fileName));
      const info = await stat(file);
      if (info.size > maxPart || info.size !== Number(meta.size)) throw Error('replay_file_unavailable');
      if (resolve(await realpath(file)).toLowerCase() !== resolve(file).toLowerCase()) throw Error('folderInvalid');
      const bytes = await demoBytes(file, maxPart);
      const form = new FormData();
      form.set('file', new Blob([bytes]), meta.fileName);
      form.set('replayId', record.id);
      form.set('fileName', meta.fileName);
      form.set('sourceName', basename(meta.sourceName || meta.fileName));
      form.set('partIndex', String(index));
      form.set('durationSec', String(seconds));
      form.set('sourceStartedAt', String(startedAt));
      const result = await post('replay-part', form);
      if (!result.ok) throw Error(result.data.error || 'replay_pending');
      await saveJson(path, { ...meta, status: 'uploaded', objectKey: result.data.objectKey || '', durationSec: seconds });
    }
  }

  function retryFinish(error) {
    if (shuttingDown || recoveryAttempts >= 7 || [
      'signed_out','different_account','live_role_required','live_profile_required',
      'replay_file_unavailable','replay_closed','private_chat_redaction_failed',
    ].includes(error)) return;
    clearTimeout(retryTimer);
    const delay = Math.min(120000, 15000 * 2 ** recoveryAttempts++);
    retryTimer = setTimeout(() => void exclusive(finish), delay);
    retryTimer.unref?.();
  }

  async function finish() {
    clearTimeout(timer);
    clearTimeout(retryTimer);
    update({ phase: 'finishing', error: '' });
    if (!record) return update({ phase: 'idle', players: [] });
    const knownClaim = record.status !== 'claiming';
    try {
      await tickJob;
      const locallyRunning = mirror.snapshot().folder === record.folder
        && !['idle', 'error'].includes(mirror.snapshot().phase);
      if (!record.stoppedAt) {
        record.stoppedAt = new Date().toISOString();
        await persist();
      }
      if (locallyRunning) {
        if (knownClaim && !record.test) await marker('finalizing');
        await mirror.stop();
      }
      const released = await post('release');
      if (!released.ok && !leaseErrors.includes(released.data.error)) throw Error(released.data.error || 'live_unavailable');
      if (record.test) {
        await clear();
        return update({ phase: 'done', parts: 0 });
      }
      await replayParts();
      const published = await post('replay-finalize', { replayId: record.id });
      if (!published.ok && !(!knownClaim && published.data.error === 'replay_not_found')) {
        throw Error(published.data.error || 'replay_pending');
      }
      const stored = await jsonFile(join(record.folder, 'live-session.json'));
      if (stored?.replayId === record.id) await marker('published');
      await clear();
      return update({ phase: 'done', parts: Number(published.data.parts || 0) });
    } catch (error) {
      const local = mirror.snapshot();
      if (local.folder === record?.folder && !['idle','error'].includes(local.phase)) await mirror.stop().catch(() => {});
      retryFinish(error.message);
      return update({ phase: 'pending', error: error.message });
    }
  }

  function schedule(delay = interval) {
    clearTimeout(timer);
    if (!['live', 'retry', 'starting'].includes(state.phase)) return;
    timer = setTimeout(() => {
      tickJob = sendSnapshot().then(({ fatal, delay: next }) => {
        if (state.phase === 'finishing') return;
        if (fatal) setImmediate(() => void exclusive(finish));
        else schedule(next);
      }).finally(() => { tickJob = null; });
    }, delay);
    timer.unref?.();
  }

  async function sendSnapshot() {
    const current = mirror.snapshot();
    if (['idle', 'error'].includes(current.phase) || current.error === 'heartbeatDelayed') return { fatal: true };
    try {
      if (current.phase === 'ready' && current.file && (current.file !== lastFile || current.bytes > lastSize)) {
        const bytes = await demoBytes(join(record.folder, 'live.demo'), maxRecording);
        const payload = trimDemoToLiveWindow(bytes);
        if (payload.length < minDemo || payload.length > LIVE_WINDOW_MAX_BYTES) throw Error('recording_size');
        const form = new FormData();
        form.set('file', new Blob([payload]), current.file);
        form.set('demoName', current.file);
        if (lastFile && current.file !== lastFile) form.set('generation', '1');
        const result = await post('snapshot', form);
        if (result.ok) {
          lastContact = Date.now();
          lastFile = current.file;
          lastSize = bytes.length;
          if (state.phase !== 'finishing') update({ phase: 'live', map: result.data.live?.mapName || recordingMap(current.file), error: '' });
          return {};
        }
        if (result.data.error === 'too_soon') return { delay: Math.max(1000, (result.retryAfter || 5) * 1000) };
        if (leaseErrors.includes(result.data.error)) return { fatal: true };
        throw Error(result.data.error || 'live_unavailable');
      }
      const result = await post('heartbeat');
      if (!result.ok) {
        if (leaseErrors.includes(result.data.error)) return { fatal: true };
        throw Error(result.data.error || 'live_unavailable');
      }
      lastContact = Date.now();
      if (state.phase !== 'finishing' && lastFile) update({ phase: 'live', error: '' });
      return {};
    } catch (error) {
      if (state.phase !== 'finishing') update({ phase: 'retry', error: error.message });
      return Date.now() - lastContact > 300000 ? { fatal: true } : { delay: retryDelay };
    }
  }

  return {
    snapshot,
    busy: () => Boolean(record || job),
    async restore() {
      if (job || shuttingDown) return state;
      if (record) return state.phase === 'pending' ? exclusive(finish) : state;
      const saved = await jsonFile(recoveryPath);
      if (!idPattern.test(saved?.id || '') || !/^\d{8,32}$/u.test(saved?.userId || '') ||
          saved.folder !== mirror.snapshot().folder) return state;
      record = saved;
      update({ phase: 'pending', test: saved.test });
      return exclusive(finish);
    },
    prepare() {
      return exclusive(async () => {
        if (record) return state;
        update({ phase: 'checking', error: '', parts: null });
        try {
          const { players } = await access(true);
          const mirrorState = await mirror.start();
          if (mirrorState.phase === 'error') throw Error(mirrorState.error);
          return update({ phase: 'prepared', players });
        } catch (error) { return update({ phase: 'error', error: error.message }); }
      });
    },
    start({ playerId, title, test } = {}) {
      return exclusive(async () => {
        if (record || state.phase !== 'prepared') return state;
        const current = mirror.snapshot();
        const name = typeof title === 'string' ? title.trim().slice(0, 80) : '';
        if (name.length < 2) return update({ error: 'title_required' });
        if (current.phase !== 'ready' || !current.file) return update({ error: 'waiting_recording' });
        update({ phase: 'starting', error: '', map: '', parts: null, test: test === true });
        let claimSent = false;
        try {
          const credentials = await access();
          if (!credentials.players.includes(playerId)) throw Error('player_forbidden');
          await demoBytes(join(current.folder, 'live.demo'), maxRecording);
          record = {
            id: randomUUID(), userId: credentials.userId, folder: current.folder,
            playerId, title: name, test: test === true, status: 'claiming',
            startedAt: new Date().toISOString(),
          };
          await persist();
          claimSent = true;
          const result = await post('claim', { playerId, title: name, demoName: current.file, test: record.test });
          if (!result.ok) {
            if (result.status < 500) claimSent = false;
            throw Error(result.data.error || 'live_unavailable');
          }
          if (result.data.replayId !== record.id) throw Error('live_unavailable');
          record.status = 'recording';
          record.test = Boolean(result.data.test);
          const started = Number(result.data.live?.startedAt || 0) * 1000;
          if (started) record.startedAt = new Date(started).toISOString();
          await persist();
          if (!record.test) await marker('recording');
          lastContact = Date.now();
          recoveryAttempts = 0;
          lastSize = 0;
          lastFile = '';
          schedule(0);
          return state;
        } catch (error) {
          if (!record || !claimSent) {
            if (record) await clear();
            return update({ phase: 'prepared', error: error.message });
          }
          retryFinish(error.message);
          return update({ phase: 'pending', error: error.message });
        }
      });
    },
    stop() {
      return exclusive(async () => {
        if (record) { recoveryAttempts = 0; return finish(); }
        await mirror.stop();
        return update({ phase: 'idle', error: '', parts: null, players: [] });
      });
    },
    accountChanged() {
      grant = null;
      expiresAt = 0;
    },
    async shutdown() {
      shuttingDown = true;
      clearTimeout(timer);
      clearTimeout(retryTimer);
      await job;
      if (record) await exclusive(finish);
      if (!record && state.phase === 'prepared') update({ phase: 'idle', players: [], error: '' });
      clearTimeout(timer);
      shuttingDown = false;
    },
  };
}

