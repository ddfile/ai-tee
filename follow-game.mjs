import { open } from 'node:fs/promises';

export function gameLogTransition(line, state) {
  const attempt = /(?:^|\s)(?:I\s+)?client: connecting to '([^']+)'\s*$/iu.exec(line);
  if (attempt) {
    state.address = /^(?:ddnet:\/\/)?[a-z0-9.-]+(?::\d{1,5})?$/iu.test(attempt[1]) ? attempt[1] : '';
    state.handshake = false;
  } else if (/(?:^|\s)client: disconnecting\./iu.test(line)) {
    state.address = '';
    state.handshake = false;
  } else if (/(?:^|\s)client: connected, sending info\s*$/iu.test(line)) {
    state.handshake = Boolean(state.address);
  } else if (state.handshake && /(?:^|\s)client\/network: loading done\s*$/iu.test(line)) {
    state.handshake = false;
    return state.address;
  }
  return '';
}

export async function followGameLog(path, onServer) {
  let file = await open(path, 'r');
  let last, offset, partial = '', stopped = false, busy = false;
  try {
    last = await file.stat();
    offset = Math.max(0, last.size - 262144);
  } finally { await file.close(); }
  const state = {};
  let readyAddress = '';
  const timer = setInterval(async () => {
    if (stopped || busy) return;
    busy = true;
    try {
      file = await open(path, 'r');
      try {
        const stat = await file.stat();
        if (stat.ino !== last.ino || stat.size < offset || stat.birthtimeMs !== last.birthtimeMs) {
          offset = 0;
          partial = '';
          state.address = '';
          state.handshake = false;
          readyAddress = '';
        }
        last = stat;
        if (stat.size <= offset) return;
        const block = Buffer.alloc(Math.min(stat.size - offset, 65536));
        const { bytesRead } = await file.read(block, 0, block.length, offset);
        offset += bytesRead;
        const lines = (partial + block.toString('latin1', 0, bytesRead)).split('\n');
        partial = lines.pop().slice(-4096);
        for (const line of lines) {
          const next = gameLogTransition(line, state);
          if (next) readyAddress = next;
          else if (/(?:^|\s)client: (?:disconnecting\.|connecting to )/iu.test(line)) readyAddress = '';
        }
        if (!stopped && offset >= stat.size && readyAddress) {
          const address = readyAddress;
          readyAddress = '';
          onServer(address);
        }
      } finally { await file.close(); }
    } catch {
      // The client can temporarily remove the file while restarting.
    } finally { busy = false; }
  }, 500);
  return () => { stopped = true; clearInterval(timer); };
}
