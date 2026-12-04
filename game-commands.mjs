// Shared with the desktop launcher. Describes only commands available in this release.
const row = (name, group, usage, en, ru, de, zh) => ({name,group,usage,text:{en,ru,de,zh}});
export const GAME_COMMANDS = [
  row('rank','stats','/rank [player] [map]','DDNet map rank','Место на карте DDNet','DDNet-Kartenrang','DDNet 地图排名'),
  row('teamrank','stats','/teamrank [player] [map]','DDNet team map rank','Командное место на карте','DDNet-Teamrang der Karte','地图团队排名'),
  row('rankpoints','stats','/rankpoints [player]','Global Rank points and position','Rank points и общее место','Globale Rank-Punkte und Platz','总 Rank 积分及排名'),
  row('teampoints','stats','/teampoints [player]','Global Team Rank points and position','Team Rank points и общее место','Globale Team-Rank-Punkte und Platz','总 Team Rank 积分及排名'),
  row('stats','stats','/stats [player]','DDNet player overview','Обзор игрока DDNet','DDNet-Spielerübersicht','DDNet 玩家概况'),
  row('playtime','stats','/playtime [player] [map]','DDStats playtime on a map','Плейтайм на карте из DDStats','DDStats-Spielzeit auf einer Karte','DDStats 地图游玩时长'),
  row('finishes','stats','/finishes [player] [map]','Number of finishes on a map','Число финишей на карте','Anzahl der Kartenabschlüsse','地图通关次数'),
  row('last','stats','/last [player] [1-10]','Latest available DDNet finishes','Последние доступные финиши DDNet','Letzte verfügbare DDNet-Abschlüsse','最近可查询的 DDNet 通关'),
  row('watch','tools','/watch [map]','Replay links','Ссылки на записи','Links zu Aufnahmen','录像链接'),
  row('timer','tools','/timer 5m | status | cancel','Countdown','Таймер','Countdown','倒计时'),
  row('stopwatch','tools','/stopwatch start | status | stop','Stopwatch','Секундомер','Stoppuhr','秒表'),
  row('dnd','tools','/dnd on [30m] | off | status | summary','Bot away notices; not native DDNet /dnd','Уведомления бота; не штатный /dnd','Abwesenheitshinweise; nicht DDNet /dnd','机器人离开提示；不是 DDNet /dnd'),
  row('language','chat','/language en | ru | de | zh | auto','Command answer language for this session','Язык команд на время подключения','Befehlssprache dieser Sitzung','本次连接的指令回复语言'),
  row('more','chat','/more','Next part of your last reply','Следующая часть ответа','Nächster Teil der Antwort','回复的下一部分'),
  row('reset','chat','/reset','Clear your conversation context','Сбросить контекст диалога','Gesprächskontext zurücksetzen','清除对话上下文'),
  row('report','chat','/report [reason]','Report your last answer','Репорт на последний ответ','Letzte Antwort melden','反馈上一条回复'),
  row('about','chat','/about','About AI Tee and its sources','О боте и источниках','Über AI Tee und Datenquellen','关于 AI Tee 及数据来源'),
  row('cmdlist','chat','/cmdlist [stats|tools|chat]','Short command directory','Краткий список команд','Kurzes Befehlsverzeichnis','简短指令目录'),
  row('help','chat','/help [command]','Usage and examples for a command','Справка и примеры одной команды','Hilfe und Beispiele zu einem Befehl','单条指令的帮助和示例'),
];
const aliases = {pt:'playtime',commands:'cmdlist'};
export const commandText = (lang,en,ru,de,zh) => ({en,ru,de,zh})[lang] || en;
export function readGameCommand(question) {
  if (typeof question !== 'string' || !question.trim().startsWith('/')) return null;
  const q = question.trim();
  if ([...q].length > 240 || /[\p{Cc}\p{Cf}]/u.test(q)) return {error:'syntax'};
  const match = /^\/([a-z]+)(?:\s+(.*))?$/iu.exec(q);
  if (!match) return {error:'syntax'};
  const name = aliases[match[1].toLowerCase()] || match[1].toLowerCase();
  const spec = GAME_COMMANDS.find(row=>row.name===name);
  return {name,args:match[2]?.trim() || '',spec,error:spec?'':'unknown'};
}
export function commandDirectory(group='', lang='en') {
  if (group && !['stats','tools','chat'].includes(group)) return commandText(lang,
    'Groups: stats, tools, chat. /help command','Разделы: stats, tools, chat. /help команда',
    'Gruppen: stats, tools, chat. /help Befehl','分类：stats、tools、chat。/help 指令');
  return ['stats','tools','chat'].filter(g=>!group||g===group).map(g=>
    g+': '+GAME_COMMANDS.filter(r=>r.group===g).map(r=>'/'+r.name).join(' · ')).join('\n')+
    '\n'+commandText(lang,'Details: /help command. Next part: /more.','Подробнее: /help команда. Дальше: /more.',
      'Details: /help Befehl. Weiter: /more.','详情：/help 指令。继续：/more。');
}
export function commandHelp(name='',lang='en') {
  name=name.trim().replace(/^\//u,'').toLowerCase();
  name=aliases[name]||name;
  if (!name) return commandText(lang,
    'Use /cmdlist for commands, /help command for examples. Public: AI Tee: /command; private: /w "AI Tee" /command.',
    'Список: /cmdlist. Примеры: /help команда. Общий чат: AI Tee: /команда; лично: /w "AI Tee" /команда.',
    'Liste: /cmdlist. Beispiele: /help Befehl. Öffentlich: AI Tee: /Befehl; privat: /w "AI Tee" /Befehl.',
    '目录：/cmdlist。示例：/help 指令。公聊：AI Tee: /指令；私聊：/w "AI Tee" /指令。');
  const spec=GAME_COMMANDS.find(r=>r.name===name);
  if (!spec) return commandText(lang,'Unknown command. /cmdlist','Неизвестная команда. /cmdlist','Unbekannter Befehl. /cmdlist','未知指令。/cmdlist');
  const sample={
    rank:'/rank anima · /rank Cireme Anima',teamrank:'/teamrank anima · /teamrank Cireme Anima',
    rankpoints:'/rankpoints · /rankpoints Cireme',teampoints:'/teampoints · /teampoints Cireme',
    stats:'/stats · /stats Cireme',playtime:'/playtime · /playtime Cireme · /playtime Anima · /playtime Cireme Anima',
    finishes:'/finishes · /finishes Cireme Anima',last:'/last · /last Cireme 5',
    watch:'/watch · /watch Anima',timer:'/timer 5m · /timer status · /timer cancel',
    stopwatch:'/stopwatch start · /stopwatch status · /stopwatch stop',dnd:'/dnd on 30m · /dnd off · /dnd summary',
    language:'/language ru · /language auto',report:'/report - wrong player',cmdlist:'/cmdlist stats',
  }[name]||'';
  const target=['rank','teamrank','playtime','finishes'].includes(name)?commandText(lang,
    'Default: you, current map. Player/map order may be reversed. Names with spaces work without quotes when unambiguous. Explicit: player=Name map=Anima.',
    'По умолчанию: ты и текущая карта. Ник и карту можно менять местами. Пробелы без кавычек допустимы при однозначности. Явно: player=Ник map=Anima.',
    'Standard: du, aktuelle Karte. Spieler/Karte dürfen vertauscht werden. Leerzeichen ohne Anführungszeichen bei eindeutigem Namen. Explizit: player=Name map=Anima.',
    '默认查询自己和当前地图。玩家与地图顺序可互换，名称无歧义时无需引号。也可使用 player=名字 map=Anima。'):'';
  return [spec.usage,spec.text[lang]||spec.text.en,sample,target].filter(Boolean).join('\n');
}
export function commandError(command,lang='en') {
  return command?.error==='unknown'?commandText(lang,
    'Unknown command /'+command.name+'. Use /cmdlist or /help command.',
    'Неизвестная команда /'+command.name+'. Список: /cmdlist; справка: /help команда.',
    'Unbekannter Befehl /'+command.name+'. /cmdlist oder /help Befehl.',
    '未知指令 /'+command.name+'。请用 /cmdlist 或 /help 指令。'):
    commandText(lang,'Invalid command. /help','Ошибка в команде. /help','Ungültiger Befehl. /help','指令格式错误。/help');
}
