import { isIPv4 } from 'node:net';

const catalogUrl = 'https://info.ddnet.org/info';

export const validKogCode = code => typeof code === 'string' && /^[A-Za-z0-9_.~+\/=-]{1,96}$/u.test(code);
export function normalizeKogCode(input) {
  if (typeof input !== 'string' || input.length > 120) return null;
  const code = input.trim();
  if (/^\/login$/iu.test(code)) return null;
  return code.replace(/^\/login[ \t]+/iu, '');
}

export function createKogDirectory(fetchInfo = fetch, now = Date.now) {
  let saved;
  let expires = 0;

  return async function isKogServer(ip, port, signal) {
    if (!isIPv4(ip) || !Number.isInteger(port) || port < 1 || port > 65535) return false;
    if (!saved || now() >= expires) {
      const response = await fetchInfo(catalogUrl, {
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
      });
      if (!response.ok) throw new Error('kog_directory_unavailable');
      const info = await response.json();
      const regions = info['servers-kog'];
      if (!Array.isArray(regions)) throw new Error('kog_directory_unavailable');
      const addresses = new Set();
      for (const region of regions) {
        for (const entries of Object.values(region?.servers ?? {})) {
          if (!Array.isArray(entries)) continue;
          for (const address of entries) if (typeof address === 'string') addresses.add(address);
        }
      }
      if (!addresses.size) throw new Error('kog_directory_unavailable');
      saved = addresses;
      expires = now() + 300000;
    }
    return saved.has(ip + ':' + port);
  };
}

export function kogLoginReply({ client_id, team, message } = {}) {
  if (client_id !== -1 || team !== 0 || typeof message !== 'string') return '';
  const line = message.trim().replace(/^\*{3} +/u, '');
  if (/^\[Accounts\] Welcome back, [^\p{Cc}\p{Cf}]{1,64}!$/u.test(line)) return 'accepted';
  if (line === '[Accounts] Your login request is now being processed. Please wait.') return 'processing';
  if (/^(?:\[Accounts\] )?(?:User does not exist|Invalid (?:login code|password)|Incorrect (?:login code|password))\.?$/iu.test(line)) return 'rejected';
  return '';
}

export function isLocalSpectator(client) {
  return client.SnapshotUnpacker.AllObjPlayerInfo.some(player => player.local && player.team === -1);
}

export function waitForKogSpectator(client, {
  code, signal, onStatus, loginTimeout = 25000, spectatorTimeout = 6000,
}) {
  if (!validKogCode(code)) return Promise.resolve('invalidCode');
  if (signal.aborted) return Promise.resolve('cancelled');

  return new Promise(resolve => {
    let phase = 'login';
    let timer;
    function finish(result) {
      phase = 'finished';
      clearTimeout(timer);
      client.off('message', onMessage);
      client.off('snapshot', onSnapshot);
      signal.removeEventListener('abort', cancel);
      resolve(result);
    }
    const cancel = () => finish('cancelled');

    function onMessage(event) {
      if (phase !== 'login') return;
      const result = kogLoginReply(event);
      if (result === 'processing') return onStatus('processing');
      if (result === 'rejected') return finish('rejected');
      if (result !== 'accepted') return;

      clearTimeout(timer);
      phase = 'spectator';
      onStatus('spectator');
      timer = setTimeout(() => finish('spectatorTimeout'), spectatorTimeout);
      try { client.game.SetTeam(-1); }
      catch { finish('transportError'); }
    }

    function onSnapshot() {
      if (phase === 'spectator' && isLocalSpectator(client)) finish('spectating');
    }

    client.on('message', onMessage);
    client.on('snapshot', onSnapshot);
    signal.addEventListener('abort', cancel, { once: true });
    onStatus('login');
    timer = setTimeout(() => finish('loginTimeout'), loginTimeout);
    try { client.game.Say('/login ' + code); }
    catch { finish('transportError'); }
    finally { code = ''; }
  });
}
