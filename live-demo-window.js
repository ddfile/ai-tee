/**
 * Sliding-window trim for LIVE demos.
 * Keeps TWDEMO header + embedded map + the last N seconds of complete chunks
 * so long races stay bounded for upload/parse instead of re-processing hours of bytes.
 *
 * IMPORTANT: do NOT rewrite tick markers to start at 0. Snapshot payloads still carry
 * absolute character.tick values; rewriting timeline ticks alone breaks character
 * dead reckoning. The viewer presents time relative to the first retained snapshot.
 */

export const LIVE_WINDOW_SEC = 210;
export const LIVE_WINDOW_MAX_BYTES = 14 * 1024 * 1024;
export const LIVE_WINDOW_MIN_KEEP_BYTES = 512 * 1024;

const CHUNK_TICK = 0x80;
const CHUNK_INLINE = 0x20;
const CHUNK_SIZE = 0x1f;
const CHUNK_SNAPSHOT = 1;

function readI32BE(bytes, offset) {
  return (bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
}

function demoChunkStart(bytes) {
  if (!bytes || bytes.length < 200) return -1;
  const version = bytes[7];
  const mapsize = readI32BE(bytes, 136);
  if (!(mapsize > 0) || mapsize > bytes.length) return -1;
  const DEMO_HEADER_SIZE = 176;
  const DEMO_TIMELINE_LENGTH = 260;
  let pos = DEMO_HEADER_SIZE + DEMO_TIMELINE_LENGTH;
  if (version >= 6) pos += 16 + 32;
  pos += mapsize;
  return pos < bytes.length ? pos : -1;
}

function walkResult(partial) {
  return {
    endPos: 0,
    firstTick: null,
    lastTick: null,
    ticks: 0,
    keepPos: null,
    keepKeyframePos: null,
    chunkStart: -1,
    ...partial
  };
}

/**
 * Walk complete chunks; optionally locate a cut point near `keepFromTick`.
 * Prefer a SNAPSHOT keyframe at/before the cut so the viewer can start cleanly.
 * Cut positions always point at the TICK marker that precedes the keyframe —
 * starting mid-payload (snapshot body without its tick) yields empty tees.
 */
export function walkDemoChunksDetailed(bytes, { keepFromTick = null } = {}) {
  const chunkStart = demoChunkStart(bytes);
  if (chunkStart < 0) return walkResult({});

  let pos = chunkStart;
  let lastTick = 0;
  let firstTick = null;
  let ticks = 0;
  let endPos = pos;
  let keepPos = null;
  let keepKeyframePos = null;
  let lastKeyframeTickPos = null;
  let lastTickPos = null;

  while (pos < bytes.length) {
    const at = pos;
    const head = bytes[pos++];
    if (head & CHUNK_TICK) {
      let tick;
      if (head & CHUNK_INLINE) {
        tick = lastTick + (head & 0x1f);
      } else {
        if (pos + 4 > bytes.length) {
          return walkResult({ endPos: at, firstTick, lastTick, ticks, keepPos, keepKeyframePos, chunkStart });
        }
        tick = readI32BE(bytes, pos);
        pos += 4;
      }
      if (firstTick == null) firstTick = tick;
      if (ticks > 0 && (tick < lastTick || tick - lastTick > 50 * 60)) {
        return walkResult({ endPos: at, firstTick, lastTick, ticks, keepPos, keepKeyframePos, chunkStart });
      }
      if (keepFromTick != null && keepPos == null && tick >= keepFromTick) {
        keepPos = at;
      }
      lastTickPos = at;
      lastTick = tick;
      ticks += 1;
      endPos = pos;
      continue;
    }

    const chunkType = (head & 0x60) >> 5;
    let size = head & CHUNK_SIZE;
    if (size === 30) {
      if (pos >= bytes.length) {
        return walkResult({ endPos: at, firstTick, lastTick, ticks, keepPos, keepKeyframePos, chunkStart });
      }
      size = bytes[pos++];
    } else if (size === 31) {
      if (pos + 2 > bytes.length) {
        return walkResult({ endPos: at, firstTick, lastTick, ticks, keepPos, keepKeyframePos, chunkStart });
      }
      size = bytes[pos] | (bytes[pos + 1] << 8);
      pos += 2;
    }
    if (size < 0 || pos + size > bytes.length) {
      return walkResult({ endPos: at, firstTick, lastTick, ticks, keepPos, keepKeyframePos, chunkStart });
    }

    if (chunkType === CHUNK_SNAPSHOT) {
      const tickPos = lastTickPos != null ? lastTickPos : at;
      if (keepFromTick != null) {
        if (lastTick <= keepFromTick) {
          lastKeyframeTickPos = tickPos;
        } else if (keepKeyframePos == null) {
          keepKeyframePos = tickPos;
        }
      }
    }

    pos += size;
    endPos = pos;
  }

  if (keepKeyframePos == null && lastKeyframeTickPos != null) {
    keepKeyframePos = lastKeyframeTickPos;
  }

  return walkResult({
    endPos,
    firstTick,
    lastTick,
    ticks,
    keepPos,
    keepKeyframePos,
    chunkStart
  });
}

/** First timeline tick in the (possibly windowed) demo — viewer seek offset. */
export function demoTickBase(bytes) {
  const walk = walkDemoChunksDetailed(bytes);
  return walk.firstTick == null ? 0 : walk.firstTick;
}

export function trimDemoToCompleteChunks(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 200) return bytes;
  const walk = walkDemoChunksDetailed(bytes);
  if (walk.endPos > 200 && walk.endPos < bytes.length) {
    return bytes.subarray(0, walk.endPos);
  }
  return bytes;
}

/**
 * Keep header+map and only the last `maxSec` of tick data (and under maxBytes).
 * Starts on a keyframe when possible. Leaves absolute ticks untouched.
 */
export function trimDemoToLiveWindow(bytes, {
  maxSec = LIVE_WINDOW_SEC,
  maxBytes = LIVE_WINDOW_MAX_BYTES
} = {}) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 200) return bytes;
  const complete = trimDemoToCompleteChunks(bytes);
  if (complete.length <= Math.min(maxBytes, LIVE_WINDOW_MIN_KEEP_BYTES * 2)) {
    return complete;
  }

  const walk = walkDemoChunksDetailed(complete);
  if (walk.firstTick == null || walk.lastTick == null || walk.chunkStart < 0 || walk.ticks < 8) {
    return complete.length > maxBytes ? complete.subarray(0, maxBytes) : complete;
  }

  const spanSec = (walk.lastTick - walk.firstTick) / 50;
  const needsTimeTrim = spanSec > maxSec + 5;
  const needsByteTrim = complete.length > maxBytes;
  if (!needsTimeTrim && !needsByteTrim) {
    return complete;
  }

  const keepSec = Math.max(45, Number(maxSec) || LIVE_WINDOW_SEC);
  const keepFromTick = walk.lastTick - Math.floor(keepSec * 50);
  const detailed = walkDemoChunksDetailed(complete, { keepFromTick });
  let keepPos = detailed.keepKeyframePos;
  if (keepPos == null || keepPos <= walk.chunkStart) {
    keepPos = detailed.keepPos;
  }
  if (keepPos == null || keepPos <= walk.chunkStart) {
    const tailBudget = Math.max(LIVE_WINDOW_MIN_KEEP_BYTES, maxBytes - walk.chunkStart);
    keepPos = Math.max(walk.chunkStart, walk.endPos - tailBudget);
  }

  const prefix = complete.subarray(0, walk.chunkStart);
  const tail = complete.subarray(keepPos, walk.endPos);
  if (!(tail.length > 64)) return complete;

  const out = new Uint8Array(prefix.length + tail.length);
  out.set(prefix, 0);
  out.set(tail, prefix.length);
  return out;
}

export async function fileToLiveWindowBlob(file, {
  maxSec = LIVE_WINDOW_SEC,
  maxBytes = LIVE_WINDOW_MAX_BYTES,
  fileName = "live.demo"
} = {}) {
  const buf = file instanceof Blob ? await file.arrayBuffer() : file;
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const windowed = trimDemoToLiveWindow(bytes, { maxSec, maxBytes });
  return new Blob([windowed], { type: "application/octet-stream" });
}
