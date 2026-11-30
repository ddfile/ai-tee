export function parseGameAddress(address) {
  if (typeof address !== 'string' || address.length > 260) return null;
  const match = /^(?:ddnet:\/\/)?([a-z0-9.-]+)(?::([0-9]{1,5}))?$/iu.exec(address.trim());
  const port = Number(match?.[2] ?? 8303);
  return match && port >= 1 && port <= 65535 ? { host: match[1], port } : null;
}

export function connectionSummary(active) {
  if (!active?.online || active.stopping) return null;
  if (active.ddfileUnavailable) return 'replyUnavailable';
  if (active.renewalFailures > 0) return 'renewalDelayed';
  return active.lastAnswerSucceeded ? 'replyWorking' : 'replyNotChecked';
}

export function connectionSnapshot({ active, following, follow, address, nickname, logReadable }) {
  const followsLog = Boolean(following || follow);
  const target = followsLog
    ? !logReadable ? 'missingLog' : !nickname ? 'missingNickname' : 'logReady'
    : parseGameAddress(address) ? 'addressReady' : 'invalidAddress';
  const connection = active?.online && !active.stopping ? 'connected'
    : active && !active.stopping ? 'connecting'
      : following ? 'waitingForGame' : 'disconnected';
  const renewal = !active?.claimed || active.stopping ? 'renewalNotRun'
    : active.renewalFailures > 0 ? 'renewalDelayed'
      : active.lastRenewal ? 'renewalSucceeded' : 'renewalPending';
  return { target, connection, renewal };
}

export async function checkDdfileConnection(request, noRequestAccess = 'noCode') {
  const notChecked = { access: noRequestAccess, reply: 'replyNotChecked' };
  if (!request) return notChecked;
  try {
    const response = await request();
    if (response.status === 401 || response.status === 403) return { ...notChecked, access: 'accessDenied' };
    if (response.status === 409) return { ...notChecked, access: 'sessionExpired' };
    const data = await response.json().catch(() => null);
    if (data?.access !== 'valid') return { ...notChecked, access: 'accessUnknown', ...(response.status >= 500 ? { reply: 'replyUnavailable' } : {}) };
    return {
      access: 'accessValid',
      reply: data.reply === 'ready' && response.ok && data.ok === true ? 'replyReady'
        : data.reply === 'unavailable' ? 'replyUnavailable' : 'replyNotChecked',
    };
  } catch {
    return { ...notChecked, access: 'accessUnknown' };
  }
}
