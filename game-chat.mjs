import { skinColorRequest } from './game-skin-color-intent.mjs';
import {commandText} from './game-commands.mjs';
import {readSkinArguments} from './game-skin-command.mjs';
import {readClanArguments} from './game-clan-command.mjs';

const limit = 124;

const reportCommand = /^(report|репорт|(?:неверный|неправильный)\s+ответ)(?=$|[\s.!?,:–—-])/iu;

export function readGameReport(question) {
  const match = reportCommand.exec(question);
  if (!match) return null;
  const suffix = question.slice(match[0].length);
  if (/^(?:[.!?]*|\s*[-–—,:]\s*\S.*)$/u.test(suffix)) return { submit: true };
  if (/^\s+(?:(?:this|that|a|the)\s+)?(?:player|user)\b/iu.test(suffix)) return null;
  return {
    hint: /\p{Script=Cyrillic}/u.test(match[0])
      ? '«репорт» отправит последний ответ. Добавь пояснение через «репорт - причина».'
      : 'Use report for the last answer. To add a note, use report - reason.',
  };
}

export function readStopwatch(question) {
  const q = question.trim().replace(/^(?:пожалуйста|please)[, ]+/iu, '').replace(/[?？.!！]+$/u, '').trim();
  if (/^(?:сколько (?:времени )?прошло|сколько натикало)$/iu.test(q)) return { action: 'status', ru: true };
  if (/^(?:how much time has passed|what(?:'s| is) the elapsed time)$/iu.test(q)) return { action: 'status', ru: false };
  const en = /^\/?stopwatch(?: (start|stop|status))?$/iu.exec(q) ||
    /^(start|stop|set) (?:(?:the|a|my) )?stopwatch$/iu.exec(q);
  if (en) return { action: en[1]?.toLowerCase() === 'set' ? 'start' : en[1]?.toLowerCase() || 'start', ru: false };
  const ru = /^\/?секундомер(?: (старт|стоп|статус))?$/iu.exec(q) ||
    /^(запусти|установи|поставь|включи|останови|выключи|покажи)(?: (?:мой|этот))? секундомер$/iu.exec(q);
  if (!ru) return null;
  return { action: ({ старт:'start', стоп:'stop', статус:'status', запусти:'start', установи:'start', поставь:'start', включи:'start', останови:'stop', выключи:'stop', покажи:'status' })[ru[1]?.toLowerCase()] || 'start', ru: true };
}

export function createGameStopwatches(now = () => performance.now()) {
  const entries = new Map();
  const command = (id, nickname, { action, ru, lang }) => {
    const tr=(en,ruText,de,zh)=>commandText(lang||(ru?'ru':'en'),en,ruText,de,zh);
    const entry = entries.get(id);
    const active = entry?.nickname === nickname ? entry : null;
    if (action === 'start') {
      if (active) return tr('Stopwatch is already running.','Секундомер уже запущен.','Stoppuhr läuft bereits.','秒表已在运行。');
      entries.set(id, { nickname, startedAt: now() });
      return tr('Stopwatch started.','Секундомер запущен.','Stoppuhr gestartet.','秒表已启动。');
    }
    if (!active) return tr('No stopwatch running.','Секундомер не запущен.','Keine Stoppuhr läuft.','秒表尚未启动。');
    const seconds = Math.floor(Math.max(0, now() - active.startedAt) / 1000);
    const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(value => String(value).padStart(2, '0')).join(':');
    if (action === 'stop') entries.delete(id);
    return tr('Elapsed ','Прошло ','Vergangen: ','已过时间：') + time + '.';
  };
  command.prune = players => {
    for (const [id, entry] of entries) if (players.get(id) !== entry.nickname) entries.delete(id);
  };
  return command;
}

const translationLanguages = {
  ru: /^(?:ru|russian|russisch|俄语|русский)$/iu,
  en: /^(?:en|english|englisch|英语|английский)$/iu,
  de: /^(?:de|german|deutsch|deutsche|德语|немецкий)$/iu,
  zh: /^(?:zh|cn|chinese|chinesisch|中文|简体中文|(?:упрощ[её]нный )?китайский)$/iu,
};

const translationCode = value => Object.keys(translationLanguages).find(code => translationLanguages[code].test(value.trim()));

export function readLastChatTranslation(question) {
  const q = question.trim();
  const forms = [
    ['ru', /^(?:(?:можешь|пожалуйста)[, ]+)?перев(?:еди|ести)\s+последнее\s+сообщение\s+от\s+(.+?)(?:\s+на\s+(.+))?$/iu],
    ['en', /^(?:(?:can|could|would) you\s+|please\s+)?translate\s+(?:the\s+)?(?:last|latest)\s+message\s+(?:from|by)\s+(.+?)(?:\s+(?:to|into)\s+(.+))?$/iu],
    ['de', /^übersetze\s+die\s+letzte\s+nachricht\s+von\s+(.+?)(?:\s+(?:auf|ins)\s+(.+))?$/iu],
    ['zh', /^翻译\s*(.+?)\s*的最后一条消息(?:\s*(?:成|为)\s*(.+))?$/u],
  ];
  const groups = [
    ['ru', /^(?:(?:можешь|пожалуйста)[, ]+)?перев(?:оди|еди|ести)\s*,?\s*(?:(?:то,?\s+)?что\s+(?:написал[аи]?|сказал[аи]?)|сообщения\s+от)\s+(.+?)(?:\s+на\s+(.+))?$/iu],
    ['ru', /^(?:(?:можешь|пожалуйста)[, ]+)?перев(?:оди|еди|ести)\s*,?\s*(?:то,?\s+)?что\s+(.+?)\s+(?:написал[аи]?|сказал[аи]?)(?:\s+на\s+(.+?))?[?!.,]*$/iu],
    ['en', /^(?:(?:can|could|would) you\s+|please\s+)?translate what (.+?) (?:just )?(?:wrote|said|typed)(?:\s+(?:to|into)\s+(.+?))?[?!.]*$/iu],
    ['de', /^übersetze,? was (.+?) geschrieben hat(?:\s+auf\s+(.+))?$/iu],
    ['zh', /^翻译\s*(.+?)\s*写的话(?:\s*(?:成|为)\s*(.+))?$/u],
  ];
  for (const [locale, pattern] of groups) {
    const match = pattern.exec(q);
    if (!match) continue;
    return { name: match[1].trim().replace(/^["«“](.+)["»”]$/u, '$1'),
      locale, language: match[2] ? translationCode(match[2].replace(/[?？.!。]+$/u,'')) : locale, group: true };
  }
  for (const [locale, pattern] of forms) {
    const match = pattern.exec(q);
    if (!match) continue;
    const name = match[1].trim().replace(/^["«“](.+)["»”]$/u, '$1');
    return { name, locale, language: match[2] ? translationCode(match[2].replace(/[?？.!。]+$/u,'')) : locale };
  }
  return null;
}

export function recentTranslationText(messages, group, now = Date.now()) {
  const latest = messages.at(-1);
  if (!latest || now - latest.at >= 120000) return '';
  let text = latest.text;
  if (!group) return text;
  for (let index = messages.length - 2; index >= 0; index--) {
    const part = messages[index];
    if (now - part.at >= 120000 || messages[index + 1].at - part.at > 12000) break;
    const joined = part.text + (/^[?!.,:;！？。，]/u.test(text) ? '' : ' ') + text;
    if ([...joined].length > limit) break;
    text = joined;
  }
  return text;
}

export function readTranslationPreference(question) {
  const match = /^(?:язык переводов|translation language)\s+(\S.*)$/iu.exec(question);
  if (!match) return null;
  if (/^(?:reset|off|сброс|выкл)$/iu.test(match[1])) return { language: '' };
  return { language: translationCode(match[1]) };
}

const literalTranslationRequests = [
  ['en', /^(?:(?:can|could|would) you\s+|please\s+)?(?:translate\b|what does\s+(?=["“«‘']))\s*/iu],
  ['ru', /^(?:(?:можешь|мог бы|пожалуйста)[, ]+)?перев(?:еди(?:те)?|ести|оди)(?=$|[\s:：])\s*/iu],
  ['de', /^(?:(?:kannst du|bitte)\s+)?übersetz(?:e|en)?\b\s*/iu],
  ['zh', /^(?:请|帮我)?翻译(?:一下)?\s*/u],
];

const translationTextLabel = /^(?:(?:this\s+)?(?:text|word|phrase)|(?:этот\s+)?(?:текст|фразу|слово)|(?:diesen\s+)?(?:text|ausdruck)|(?:dieses\s+)?wort|(?:这段|这个)?(?:文本|句子|词语?))(?=\s*[:："“«'‘「『]|\s+(?:to|into|на|auf|ins|for|для|für)\s|\s*[成为]|$)\s*/iu;
const translationQuotes = /^(?:"(.+)"|“(.+)”|«(.+)»|'(.+)'|‘(.+)’|「(.+)」|『(.+)』)$/u;

export function readGameTranslation(question, preferredLanguage = '') {
  question = question.trim();
  const request = literalTranslationRequests.find(([, pattern]) => pattern.test(question));
  if (!request) return null;
  const [locale, prefix] = request;
  const to = /^(?:to|into|на|auf|ins)\s+|^[成为]\s*/iu;
  const forPlayer = /^(?:for|для|für)\s+/iu;
  const body = question.replace(prefix, '').replace(translationTextLabel, '')
    .replace(/^(?:this|it|это|das|es)\s+(?=(?:to|into|на|auf|ins|for|для|für)\s)/iu, '');
  const separator = body.search(/[:：]/u);
  const header = separator >= 0 ? body.slice(0, separator).trim() : '';
  let payload = body;
  let language = translationCode(preferredLanguage) || locale;
  let recipient = '';
  if (to.test(header) || forPlayer.test(header)) {
    const match = /^(?:to|into|на|auf|ins)\s+(.+?)\s+(?:for|для|für)\s+(.+)$/iu.exec(header);
    const addressed = /^(?:for|для|für)\s+(.+?)(?:\s+(?:to|into|на|auf|ins)\s+(.+))?$/iu.exec(header);
    recipient = match?.[2] || addressed?.[1] || '';
    const destination = match?.[1] || addressed?.[2] || (!addressed && header.replace(to, ''));
    if (destination) language = translationCode(destination);
    payload = body.slice(separator + 1);
  } else if (to.test(body) || forPlayer.test(body)) {
    if (forPlayer.test(body)) return {};
    const destination = body.replace(to, '');
    const boundaries = [...destination.matchAll(/\s+/gu)];
    const match = boundaries.find(space => translationCode(destination.slice(0, space.index)));
    if (!match) return {};
    language = translationCode(destination.slice(0, match.index));
    payload = destination.slice(match.index).trim()
      .replace(/^(?:the\s+(?:text|words?|phrase)|(?:этот\s+)?текст|слова?|diesen text)\s+/iu, '');
    if (forPlayer.test(payload)) return {};
  }
  payload = payload.replace(/^[:：]\s*/u, '').trim();
  if (/^what does\s+/iu.test(question)) payload = payload.replace(/\s+mean\s*[?？]?$/iu, '');
  const suffix = /^(.+["”»'’」』])\s*(?:(?:to|into|на|auf|ins)\s+|[成为]\s*)(.+?)[?？]?$/iu.exec(payload);
  if (suffix && translationQuotes.test(suffix[1])) {
    language = translationCode(suffix[2]);
    payload = suffix[1];
  }
  const quotes = translationQuotes.exec(payload);
  const text = (quotes ? quotes.slice(1).find(Boolean) : payload).trim();
  if (!language || !text || [...text].length > limit) return {};
  const recipientQuotes = translationQuotes.exec(recipient);
  return { language, text, recipient: recipientQuotes ? recipientQuotes.slice(1).find(Boolean) : recipient };
}

export function pickGameMap(question, random = Math.random) {
  const match = /^(?:выбери(?: карту)? из|(?:pick|choose)(?: a map)? (?:from|between))\s+(.+)$/iu.exec(question.trim());
  if (!match) return null;
  const list = match[1].replace(/[?？!.]+$/u, '');
  const options = [...new Set(list.split(/,(?=(?:[^"«»]*["«»][^"«»]*["«»])*[^"«»]*$)\s*(?:(?:и|and|or|или)\s+)?|\s+(?:и|and|or|или)\s+(?=(?:[^"«»]*["«»][^"«»]*["«»])*[^"«»]*$)/iu)
    .map(value => value.trim().replace(/^["«](.+)["»]$/u, '$1'))
    .filter(Boolean))];
  if (options.length < 2 || options.length > 8 || options.some(value => value.length > 64 || /[\u0000-\u001f\u007f]/u.test(value))) return '';
  return options[Math.floor(random() * options.length)];
}

export function readTranslationReply(question) {
  const match = /^(?:reply|ответь)(?:\s+(.+?))?\s*:\s*(\S.*)$/iu.exec(question);
  return match ? {
    recipient: match[1]?.trim().replace(/^["«“](.+)["»”]$/u, '$1') || '',
    text: match[2].trim(),
  } : null;
}

export function gameWhisperLine(name, text) {
  const target = name.replace(/["\\]/g, '\\$&');
  const prefix = `/w "${target}" `;
  const content = text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (!name || !content || /[\u0000-\u001f\u007f]/.test(name)) return '';
  const room = limit - [...prefix].length;
  return room > 0 ? prefix + [...content].slice(0, room).join('') : '';
}

function ddnetSkinColor(packed) {
  const hue = (packed >>> 16) & 255;
  const saturation = (packed >>> 8) & 255;
  const lightness = packed & 255;
  const byte = value => String(value).padStart(3, '0');
  // DDNet's Tee sliders display lightness on the 50–100% scale.
  return `Hue ${(hue * 360 / 255).toFixed(1)}° (${byte(hue)}) · Sat. ${(saturation * 100 / 255).toFixed(1)}% (${byte(saturation)}) · Lht. ${(50 + lightness * 50 / 255).toFixed(1)}% (${byte(lightness)})`;
}

export function gameServerAnswer(question, authorId, players, mapName, authorInfo) {
  const color = skinColorRequest(question);
  question = question.trim().replace(/\s+/gu, ' ')
    .replace(/^(?:подскажи(?:те)?|скажи(?:те)?|please|bitte)[, ]+|^请问[，, ]*/iu, '')
    .replace(/[, ]+(?:пожалуйста|please|bitte)([?!.]*)$/iu, '$1');
  const ru = /\p{Script=Cyrillic}/u.test(question);
  const zh = /\p{Script=Han}/u.test(question);
  const de = /^(?:mein\p{L}*|welch\p{L}*|was|wer|wie|in welchem|skinfarben|clan von|spieler)\b/iu.test(question);
  const local = (en, russian, german, chinese) => ({ru:russian, de:german, zh:chinese, en})[color?.lang] ||
    (zh ? chinese : ru ? russian : de ? german : en);
  const readOnly = !/^(?:поменяй|измени|установи|set|change|switch|ändere|wechsel|更换|修改)(?:\s|(?=皮肤|颜色|战队))/iu.test(question);
  if (!readOnly) return null;
  const deMap = /^(?:auf welcher (?:map|karte) (?:sind wir|bin ich)|welche (?:map|karte) spielen wir(?: gerade)?|aktuelle (?:map|karte))[?!]*$/iu.test(question);
  const zhMap = /^(?:我们现在在哪张地图|我们在哪张地图|现在(?:是)?哪张地图|当前地图)[?？!！]*$/u.test(question);
  const ruMap = /^(?:на какой карте (?:мы|я)(?: (?:сейчас|щас))?(?: (?:нахожусь|находимся|играю|играем))?|какая (?:сейчас|щас) карта|текущая карта)[?!]*$/iu.test(question);
  const enMap = /^(?:what(?:'s| is) the (?:current )?map(?: called)?|what(?:'s| is) this map called|(?:what|which) map (?:are we on|am i on|are we playing|is this)|current map)[?!]*$/iu.test(question);
  if (deMap || zhMap || ruMap || enMap) {
    const [label, missing] = deMap ? ['Aktuelle Map', 'Der Server hat noch keinen Mapnamen gemeldet.'] :
      zhMap ? ['当前地图', '服务器尚未报告地图名称。'] :
      ruMap ? ['Текущая карта', 'Сервер пока не сообщил название карты.'] :
      ['Current map', 'The server has not reported its map yet.'];
    return mapName ? label + ': ' + mapName : missing;
  }
  if (/^(?:кто (?:сейчас )?на (?:этом )?сервере(?: играет)?|кто (?:тут|здесь) играет|игроки на сервере|who(?:'s| is) (?:playing )?(?:on|in) (?:(?:this|the) )?server(?: right now| now)?|(?:who(?:'s| is)|(?:which|what) players are) online (?:here|on this server)|(?:online )?players|wer ist (?:gerade )?auf dem server|服务器上有谁)[?？!！]*$/iu.test(question)) {
    const names = players.map(player => player.name).filter(name => typeof name === 'string' && name.trim());
    const shown = names.slice(0, 8).join(', ');
    return shown ? local('Visible players ', 'Вижу ', 'Sichtbare Spieler ', '可见玩家 ') + names.length + ': ' + shown +
      (names.length > 8 ? ' +' + (names.length - 8) : '') : local('No players visible.', 'Не вижу игроков.', 'Keine Spieler sichtbar.', '当前没有可见玩家。');
  }
  const ownClan = /^(?:какой (?:у меня клан|мой клан)|как называется мой клан|в каком клане я(?: сейчас)?|мой клан|what(?:'s| is) my clan(?: called)?|what clan am i in|my clan|mein clan|was ist mein clan|wie heißt mein clan|in welchem clan bin ich|我的战队|我在哪个战队)[?？!！]*$/iu.test(question);
  const namedClan = /^(?:какой клан у|клан игрока|clan of|what(?:'s| is) the clan of|clan von|welchen clan hat)\s+(.+)$/iu.exec(question)?.[1]?.trim() ||
    /^what(?:'s| is) (.+?)[’']s clan(?: called)?[?!.]*$/iu.exec(question)?.[1] ||
    /^what clan (?:is (.+?) in|does (.+?) belong to)[?!.]*$/iu.exec(question)?.slice(1).find(Boolean) ||
    /^(.+?)\s*的战队[?？!！]*$/u.exec(question)?.[1]?.trim();
  const clan = ownClan || Boolean(namedClan);
  const own = ownClan || color?.own || /^(?:какой у меня скин|мой скин|what(?:'s| is) my skin|my skin|mein skin|welchen skin habe ich|我的皮肤)[?？!！]*$/iu.test(question);
  const namedAppearance = /^(?:(?:а|так) )?(?:какой (?:сейчас )?скин(?: сейчас)? у|что за скин(?: сейчас)? у|(?:какие цвета|какой цвет|цвета?) (?:у скина|скина(?: у)?))\s+(.+)$/iu.exec(question)?.[1]
    || /^(?:skin (?:colou?rs? )?of|what(?:'s| is) the (?:current )?skin(?: colou?r)? of|what are the skin colou?rs? of|skinfarben von|welchen skin hat)\s+(.+)$/iu.exec(question)?.[1]
    || /^what skin is (.+?) (?:currently )?(?:using|wearing)[?!.]*$/iu.exec(question)?.[1]
    || /^what(?:'s| is) the colou?r of (.+?)[’']s skin[?!.]*$/iu.exec(question)?.[1]
    || /^what(?:'s| is) (.+?)[’']s (?:skin(?: colou?r)?|current skin)[?!.]*$/iu.exec(question)?.[1]
    || /^what colou?r is (.+?)[’']s skin[?!.]*$/iu.exec(question)?.[1]
    || /^(.+?)\s*的皮肤(?:颜色)?[?？!！]*$/u.exec(question)?.[1];
  const named = (namedClan || color?.name || namedAppearance)?.trim();
  if (!own && !named) return null;
  const explicit = color?.exact ? color.name : named?.match(/^["«“](.+)["»”]\s*[?？!！.]*$/u)?.[1];
  const matches = own && authorInfo?.id === authorId && authorInfo.name ? [authorInfo]
    : own ? players.filter(player => player.id === authorId)
    : players.filter(player => player.name === (explicit || named));
  if (!own && !explicit && !matches.length) {
    // Prefer a literal match first: punctuation may be part of a DDNet nickname.
    let candidate = named;
    while (/[?？!！.]$/u.test(candidate) && !matches.length) {
      candidate = candidate.slice(0, -1).trimEnd();
      matches.push(...players.filter(player => player.name === candidate));
    }
  }
  if (color?.loose && !matches.length) return null;
  if (matches.length > 1) return local('Multiple visible players have that nickname.', 'Вижу несколько игроков с таким ником.', 'Mehrere sichtbare Spieler haben diesen Namen.', '有多位可见玩家使用此昵称。');
  const player = matches[0];
  if(color&&!player)return local('That player is not visible on this server.','Не вижу этого игрока на текущем сервере.','Dieser Spieler ist auf diesem Server nicht sichtbar.','当前服务器看不到该玩家。');
  if (clan) {
    if (typeof player?.clan !== 'string') return local('I cannot see clan data for that player.', 'Не вижу данные клана этого игрока.', 'Der Clan dieses Spielers ist nicht sichtbar.', '看不到该玩家的战队信息。');
    return player.name + local(' · clan: ', ' · клан: ', ' · Clan: ', ' · 战队：') + (player.clan || local('none', 'не указан', 'keiner', '无'));
  }
  return snapshotSkinAnswer(player,{colors:Boolean(color),own,copy:local});
}

export function snapshotSkinAnswer(player,{colors=false,own=false,copy}) {
  const skin = typeof player?.skin === 'string' ? player.skin.trim() : '';
  if (!skin && !colors) return copy('I can’t see the current skin name on this server.', 'На этом сервере не вижу название текущего скина.', 'Ich sehe den aktuellen Skinnamen auf diesem Server nicht.', '当前服务器未显示这个皮肤名称。');
  const validColor = value => Number.isInteger(value) && value >= 0 && value <= 0xffffff;
  const custom = player?.use_custom_color===1||player?.use_custom_color===true;
  const target = !own ? player?.name : '';
  if (colors && custom) {
    const body=validColor(player.color_body)?ddnetSkinColor(player.color_body):copy('unavailable','недоступны','nicht verfügbar','不可用');
    const feet=validColor(player.color_feet)?ddnetSkinColor(player.color_feet):copy('unavailable','недоступны','nicht verfügbar','不可用');
    if (validColor(player.color_body)&&player.color_body === player.color_feet) {
      return [target, copy('Body & feet', 'Тело и ноги', 'Körper & Füße', '身体和脚'), body].filter(Boolean).join(' · ');
    }
    return [
      [target, copy('Body', 'Тело', 'Körper', '身体'), body].filter(Boolean).join(' · '),
      copy('Feet', 'Ноги', 'Füße', '脚') + ' · ' + feet,
    ];
  }
  const status = custom
    ? copy('custom colors', 'пользовательские цвета', 'Benutzerdefinierte Farben', '自定义颜色')
    : player?.use_custom_color === 0 || player?.use_custom_color === false
      ? copy('default skin colors', 'цвета скина по умолчанию', 'Standardfarben des Skins', '皮肤默认颜色')
      : copy('live skin colors unavailable', 'текущие цвета скина недоступны', 'Aktuelle Skinfarben nicht verfügbar', '当前皮肤颜色不可用');
  return [target, skin, status].filter(Boolean).join(' · ');
}

export function localSkinCommand(command,authorId,players,authorInfo,lang='en') {
  if(!command||!['skin','colors'].includes(command.name))return null;
  const copy=(en,ru,de,zh)=>commandText(lang,en,ru,de,zh);
  let request;
  try{request=readSkinArguments(command.args,{colors:command.name==='colors'});}catch{return {reply:copy('Invalid skin command. /help skin','Ошибка в команде. /help skin','Ungültiger Skin-Befehl. /help skin','皮肤指令格式有误。/help skin')};}
  if(!['colors','appearance','auto'].includes(request.mode))return {lookup:request};
  const own=!request.query;
  const matches=own&&authorInfo?.id===authorId?[authorInfo]:players.filter(p=>own?p.id===authorId:p.name===request.query);
  if(request.mode==='auto'&&!matches.length)return {lookup:request};
  if(matches.length!==1)return {reply:matches.length>1?copy('Several players have that exact nickname.','Несколько игроков с таким точным ником.','Mehrere Spieler haben diesen exakten Namen.','有多位玩家使用此确切昵称。'):copy('That player is not visible on this server.','Не вижу этого игрока на текущем сервере.','Dieser Spieler ist auf diesem Server nicht sichtbar.','当前服务器看不到该玩家。')};
  return {reply:snapshotSkinAnswer(matches[0],{colors:request.mode==='colors',own,copy})};
}

export function localClanCommand(command,authorId,players,authorInfo,lang='en') {
  if(command?.name!=='clan')return null;
  const copy=(en,ru,de,zh)=>commandText(lang,en,ru,de,zh);
  let request;
  try{request=readClanArguments(command.args);}catch{return {reply:copy('Invalid command. /help clan','Ошибка в команде. /help clan','Ungültiger Befehl. /help clan','指令格式有误。/help clan')};}
  const own=!request.query,matches=own&&authorInfo?.id===authorId?[authorInfo]:players.filter(p=>own?p.id===authorId:p.name===request.query);
  if(request.mode!=='player') {
    const tag=request.query||matches[0]?.clan;
    return typeof tag==='string'&&tag.trim()&&[...tag].length<=32&&!/[\p{Cc}\p{Cf}]/u.test(tag)?{tag}:
      {reply:copy('Your clan tag is unavailable. Add a tag: /clan online Tag','Твой тег не указан. Укажи тег: /clan online Тег','Dein Clan-Tag fehlt. Gib ein Tag an: /clan online Tag','你的战队标签不可用，请指定：/clan online 标签')};
  }
  if(matches.length!==1)return {reply:copy('No unique visible player with that exact nickname.','Не вижу одного игрока с таким точным ником.','Kein eindeutiger sichtbarer Spieler mit diesem exakten Namen.','未找到使用此确切昵称的唯一可见玩家。')};
  const player=matches[0];
  return {reply:player.name+' · '+copy('Clan: ','Клан: ','Clan: ','战队：')+(typeof player.clan==='string'?player.clan||copy('none','не указан','keiner','无'):copy('unavailable','нет данных','nicht verfügbar','不可用'))};
}

function splitAtWord(text, size) {
  const characters = [...text];
  if (characters.length <= size) return [text, ''];
  const candidate = characters.slice(0, size).join('');
  const boundary = candidate.lastIndexOf(' ');
  const first = boundary > candidate.length / 2 ? candidate.slice(0, boundary) : candidate;
  return [first, text.slice(first.length).trimStart()];
}

export function gameChatLines(nickname, reply, budget = limit, page = {}) {
  page.remaining = "";
  const clean = value => String(value || '')
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, '$1')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
  const [text, next] = Array.isArray(reply) ? reply.map(clean) : [clean(reply)];
  if (!text) return [];
  const prefix = nickname + ': ';
  const size = budget - [...prefix].length;
  const [first, overflow] = splitAtWord(text, size);
  const rest = [overflow, next].filter(Boolean).join(' ');
  if (!rest) return [prefix + first];
  const continuation = '↳ ';
  const room = budget - [...continuation].length;
  if ([...rest].length <= room) return [prefix + first, continuation + rest];
  const [second, remaining] = splitAtWord(rest, room - 1);
  page.remaining = remaining;
  return [prefix + first, continuation + second + '…'];
}

export function readGameTimer(question) {
  const text = question.trim().replace(/^(?:please|пожалуйста)[, ]+/iu, '').replace(/[.!?。！？]+$/u, '').trim();
  if (/^(?:отмени(?:ть)?|сбрось)\s+таймер$/iu.test(text)) return { language: 'ru', action: 'cancel' };
  if (/^сколько\s+(?:времени\s+)?осталось(?:\s+на\s+таймере)?$/iu.test(text)) return { language: 'ru', action: 'status' };
  if (/^(?:cancel|stop)\s+(?:(?:my|the)\s+)?timer$/i.test(text)) return { language: 'en', action: 'cancel' };
  if (/^(?:timer status|time left|how much time (?:is )?left)$/i.test(text)) return { language: 'en', action: 'status' };
  const words = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, один: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5 };
  const count = amount => amount ? words[amount.toLowerCase()] ?? Number(amount) : 1;
  const ru = /^(?:(?:поставь|запусти|включи|установи)(?: мне)?\s+)?таймер\s+(?:на\s+)?(?:(\d+|один|одну|два|две|три|четыре|пять)\s*)?(минуту|минуты|минут|мин|секунду|секунды|секунд|сек)$/iu.exec(text);
  if (ru) return { language: 'ru', seconds: count(ru[1]) * (ru[2].toLowerCase().startsWith('мин') ? 60 : 1) };
  const en = /^(?:(?:set|start)\s+(?:(?:a|my|the)\s+)?)?timer\s+(?:(?:for|to)\s+)?(\d+|one|two|three|four|five|a)\s*(minutes?|mins?|m|seconds?|secs?|s)$/iu.exec(text);
  if (en) return { language: 'en', seconds: count(en[1]) * (/^m/i.test(en[2]) ? 60 : 1) };
  return null;
}
