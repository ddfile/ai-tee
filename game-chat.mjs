const limit = 124;

function splitAtWord(text, size) {
  const characters = [...text];
  if (characters.length <= size) return [text, ''];
  const candidate = characters.slice(0, size).join('');
  const boundary = candidate.lastIndexOf(' ');
  const first = boundary > candidate.length / 2 ? candidate.slice(0, boundary) : candidate;
  return [first, text.slice(first.length).trimStart()];
}

export function gameChatLines(nickname, reply) {
  const text = String(reply || '')
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, '$1')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const prefix = nickname + ': ';
  const size = limit - [...prefix].length;
  const [first, rest] = splitAtWord(text, size);
  if (!rest) return [prefix + first];
  const continuation = '↳ ';
  const room = limit - [...continuation].length;
  if ([...rest].length <= room) return [prefix + first, continuation + rest];
  const [second] = splitAtWord(rest, room - 1);
  return [prefix + first, continuation + second + '…'];
}

export function readGameTimer(question) {
  const text = question.trim().replace(/[.!?。！？]+$/u, '').trim();
  if (/^(?:отмени(?:ть)?|сбрось)\s+таймер$/iu.test(text)) return { language: 'ru', action: 'cancel' };
  if (/^сколько\s+(?:времени\s+)?осталось(?:\s+на\s+таймере)?$/iu.test(text)) return { language: 'ru', action: 'status' };
  if (/^(?:cancel|stop)\s+(?:(?:my|the)\s+)?timer$/i.test(text)) return { language: 'en', action: 'cancel' };
  if (/^(?:timer status|time left|how much time (?:is )?left)$/i.test(text)) return { language: 'en', action: 'status' };
  const ru = /^(?:поставь\s+)?таймер\s+(?:на\s+)?(?:(\d+)\s*)?(минуту|минуты|минут|мин|секунду|секунды|секунд|сек)$/iu.exec(text);
  if (ru) return { language: 'ru', seconds: Number(ru[1] || 1) * (ru[2].toLowerCase().startsWith('мин') ? 60 : 1) };
  const en = /^(?:set\s+(?:a\s+)?)?timer\s+(?:(?:for|to)\s+)?(\d+|one|a)\s*(minutes?|mins?|m|seconds?|secs?|s)$/iu.exec(text);
  if (en) return { language: 'en', seconds: (Number(en[1]) || (en[1] === '0' ? 0 : 1)) * (/^m/i.test(en[2]) ? 60 : 1) };
  return null;
}
