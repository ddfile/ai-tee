const limit = 124;

export function gameServerAnswer(question, authorId, players) {
  const ru = /\p{Script=Cyrillic}/u.test(question);
  if (/^(?:кто (?:сейчас )?на сервере|игроки на сервере|(?:who(?:'s| is) (?:on|in) (?:this|the) server|(?:online )?players))[?!]*$/iu.test(question)) {
    const names = players.map(player => player.name).filter(name => typeof name === 'string' && name.trim());
    const shown = names.slice(0, 8).join(', ');
    return shown ? (ru ? 'Вижу ' : 'Visible players ') + names.length + ': ' + shown +
      (names.length > 8 ? ' +' + (names.length - 8) : '') : ru ? 'Не вижу игроков.' : 'No players visible.';
  }
  const own = /^(?:какой у меня скин|мой скин|какие (?:у меня цвета(?: скина)?|цвета у моего скина)|what(?:'s| is) my skin|my skin(?: colors?)?|what are my skin colors?)[?!]*$/iu.test(question);
  const named = /^(?:какой скин у|(?:какие )?цвета (?:у скина|скина|у)|skin (?:colors? )?of|what(?:'s| is) the skin of|what are the skin colors? of)\s+(.+)$/iu.exec(question)?.[1]?.trim();
  if (!own && !named) return null;
  const explicit = named?.match(/^["«“](.+)["»”][?!]*$/u)?.[1];
  const matches = own ? players.filter(player => player.id === authorId)
    : players.filter(player => player.name === (explicit || named));
  if (!own && !explicit && !matches.length && /\?$/.test(named)) {
    matches.push(...players.filter(player => player.name === named.slice(0, -1).trim()));
  }
  if (matches.length > 1) return ru ? 'Вижу несколько игроков с таким ником.' : 'Multiple visible players have that nickname.';
  const player = matches[0];
  if (!player?.skin) return ru ? 'Не вижу данные скина этого игрока.' : 'I cannot see skin data for that player.';
  const colors = player.use_custom_color && Number.isInteger(player.color_body) && Number.isInteger(player.color_feet)
    ? (ru ? `тело ${player.color_body >>> 0}, ноги ${player.color_feet >>> 0}` : `body ${player.color_body >>> 0}, feet ${player.color_feet >>> 0}`)
    : player.use_custom_color ? (ru ? 'цвета недоступны' : 'colors unavailable')
      : (ru ? 'цвета скина по умолчанию' : 'default skin colors');
  return `${own ? '' : player.name + ' · '}${player.skin} · ${colors}`;
}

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
