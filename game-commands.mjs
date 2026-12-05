// Shared with the desktop launcher. Describes only commands available in this release.
import {commandAlias,commandNameLanguage,localizedCommandName,commandWord,localCommandArguments,commandUsage,commandSamples,localizeCommandReferences} from './game-command-locales.mjs';
export {localizedCommandName,commandUsage} from './game-command-locales.mjs';
const row = (name, group, usage, en, ru, de, zh) => ({name,group,usage,text:{en,ru,de,zh}});
export const GAME_COMMANDS = [
  row("wiki","tools","/wiki question","Search the DDNet Wiki","Поиск в DDNet Wiki","DDNet-Wiki durchsuchen","搜索 DDNet Wiki"),
  row("bind","tools","/bind action","Verified bind instructions","Проверенные инструкции для биндов","Geprüfte Bind-Anleitungen","已核实的绑定说明"),
  row("version","tools","/version [ddnet|tclient|bestclient|frametee]","Latest published client version and changes","Последняя версия клиента и изменения","Neueste Client-Version und Änderungen","最新已发布客户端版本及改动"),
  row("news","tools","/news [ddnet|ddfile] [topic]","Official announcements and history","Официальные новости и история","Offizielle Neuigkeiten und Geschichte","官方新闻与历史"),
  row("streams","community","/streams [live|all]","Current Twitch streams or channel directory","Стримы сейчас или каталог Twitch","Aktuelle Twitch-Streams oder Kanalverzeichnis","当前 Twitch 直播或频道目录"),
  row("developers","community","/developers [ddnet|tclient|bestclient|frametee]","Confirmed technical team and contributors","Подтверждённая техкоманда и участники разработки","Bestätigtes Technikteam und Mitwirkende","已确认的技术团队与贡献者"),
  row("files","community","/files [player]","Public DDFile recordings for a player","Публичные записи игрока в DDFile","Öffentliche DDFile-Aufnahmen eines Spielers","玩家的公开 DDFile 录像"),
  row("updates","community","/updates [player] [teehistorian|files]","Public file and result change history","Публичная история файлов и результатов","Öffentliche Datei- und Ergebnisänderungen","公开文件和成绩变更历史"),
  row('rank','stats','/rank [player] [map]','DDNet map rank','Место на карте DDNet','DDNet-Kartenrang','DDNet 地图排名'),
  row('teamrank','stats','/teamrank [player] [map]','DDNet team map rank','Командное место на карте','DDNet-Teamrang der Karte','地图团队排名'),
  row('points','stats','/points [player] [category]','Completion points and position','Очки прохождений и место','Abschlusspunkte und Platz','通关积分及排名'),
  row('top','maps','/top [map] [rank|team]','Five current DDNet map records','Пять текущих рекордов карты DDNet','Fünf aktuelle DDNet-Kartenrekorde','当前 DDNet 地图的前五条纪录'),
  row('teamtop','maps','/teamtop [map]','Five current team map records','Пять текущих командных рекордов карты','Fünf aktuelle Team-Kartenrekorde','当前地图的前五条团队纪录'),
  {...row('67','chat','/67','67','67','67','67'),hidden:true},
  row('rankpoints','stats','/rankpoints [player] [category]','Rank points and position, global or by category','Rank points и место: общие или по категории','Rank-Punkte und Platz, global oder je Kategorie','总计或按类别查询 Rank 积分及排名'),
  row('teampoints','stats','/teampoints [player] [category]','Team Rank points and position, global or by category','Team Rank points и место: общие или по категории','Team-Rank-Punkte und Platz, global oder je Kategorie','总计或按类别查询 Team Rank 积分及排名'),
  row('stats','stats','/stats [player]','DDNet player overview','Обзор игрока DDNet','DDNet-Spielerübersicht','DDNet 玩家概况'),
  row('playtime','stats','/playtime [player] [map]','DDStats playtime on a map','Плейтайм на карте из DDStats','DDStats-Spielzeit auf einer Karte','DDStats 地图游玩时长'),
  row('finishes','stats','/finishes [player] [map]','Number of finishes on a map','Число финишей на карте','Anzahl der Kartenabschlüsse','地图通关次数'),
  row('last','stats','/last [player] [1-10]','Latest available DDNet finishes','Последние доступные финиши DDNet','Letzte verfügbare DDNet-Abschlüsse','最近可查询的 DDNet 通关'),
  row('cp','stats','/cp [player] [vs player] [map] [cp=1-25]','Saved DDStats splits; two players compare','Сохранённые CP из DDStats; сравнение двух игроков','Gespeicherte DDStats-Zwischenzeiten; Spielervergleich','已保存 DDStats 分段；可比较两位玩家'),
  row('progress','stats','/progress [player] [category] [by author]','Completion in the current DDNet catalog','Прогресс по текущему каталогу DDNet','Fortschritt im aktuellen DDNet-Katalog','当前 DDNet 目录的通关进度'),
  row('activity','stats','/activity [player] [today|yesterday|1-365d]','Daily DDNet activity in whole hours','Дневная активность DDNet в целых часах','DDNet-Tagesaktivität in ganzen Stunden','DDNet 每日活跃整小时时长'),
  row('partners','community','/partners [player] [ddnet|ddstats]','Frequent finish partners in the source','Частые напарники по финишам из источника','Häufige Zielpartner der Quelle','来源中常一起通关的队友'),
  row('clan','community','/clan [player] | online|maps|servers|activity [tag]','Current clan tag or public online presence','Текущий тег или присутствие клана онлайн','Aktuelles Clan-Tag oder öffentliche Online-Präsenz','当前战队标签或公开在线情况'),
  row('skin','skins','/skin [player|name|description|by author]','Current skin or catalog search','Текущий скин или поиск по каталогу','Aktueller Skin oder Katalogsuche','当前皮肤或目录搜索'),
  row('colors','skins','/colors [player]','Live body and feet color sliders','Текущие цвета тела и ног','Aktuelle Körper- und Fußfarben','当前身体和脚的颜色滑块值'),
  row('watch','maps','/watch [ddnet|ddfile] [map] [rank|team]','Replay links; viewer source is separate from project','Записи; сайт просмотра отдельно от проекта карты','Aufnahmen; Wiedergabeseite getrennt vom Kartenprojekt','录像；播放网站与地图项目分别选择'),
  row('map','maps','/map [project] [map]','Map details and current DDNet records','Сведения о карте и текущие рекорды DDNet','Karteninfos und aktuelle DDNet-Rekorde','地图信息和当前 DDNet 纪录'),
  row('mapstats','maps','/mapstats [map] [metric]','Map finishes, ranks, playtime or demos','Финиши, рекорды, плейтайм или демо карты','Abschlüsse, Ränge, Spielzeit oder Demos','地图通关、排名、时长或录像统计'),
  row('maps','maps','/maps [author] [category] [stars=0-5]','Filter the map catalog','Отбор карт из каталога','Kartenkatalog filtern','筛选地图目录'),
  row('pick','maps','/pick [unfinished|together player|rematch player] [filters]','DDNet map selection using saved finishes','Подбор DDNet по сохранённым прохождениям','DDNet-Auswahl anhand gespeicherter Abschlüsse','根据已保存通关记录选择 DDNet 地图'),
  row('next','maps','/next','Next matching maps','Следующие подходящие карты','Nächste passende Karten','下一批匹配地图'),
  row('skip','maps','/skip','Exclude this pick, keep the conditions','Исключить вариант, сохранив условия','Diesen Vorschlag ausschließen, Filter behalten','排除此推荐并保留筛选条件'),
  row('timer','tools','/timer 5m | status | cancel','Countdown','Таймер','Countdown','倒计时'),
  row('stopwatch','tools','/stopwatch start | status | stop','Stopwatch','Секундомер','Stoppuhr','秒表'),
  row('dnd','tools','/dnd on [30m] | off | status | summary','Bot away notices; not native DDNet /dnd','Уведомления бота; не штатный /dnd','Abwesenheitshinweise; nicht DDNet /dnd','机器人离开提示；不是 DDNet /dnd'),
  row('language','chat','/language en | ru | de | zh | auto','Command answer language for this session','Язык команд на время подключения','Befehlssprache dieser Sitzung','本次连接的指令回复语言'),
  row('more','chat','/more','Next part of your last reply','Следующая часть ответа','Nächster Teil der Antwort','回复的下一部分'),
  row('reset','chat','/reset','Clear your conversation context','Сбросить контекст диалога','Gesprächskontext zurücksetzen','清除对话上下文'),
  row('report','chat','/report [reason]','Report your last answer','Репорт на последний ответ','Letzte Antwort melden','反馈上一条回复'),
  row('about','chat','/about','About AI Tee and its sources','О боте и источниках','Über AI Tee und Datenquellen','关于 AI Tee 及数据来源'),
  row('cmdlist','chat','/cmdlist [stats|maps|skins|community|tools|chat]','Short command directory','Краткий список команд','Kurzes Befehlsverzeichnis','简短指令目录'),
  row('help','chat','/help [command]','Usage and examples for a command','Справка и примеры одной команды','Hilfe und Beispiele zu einem Befehl','单条指令的帮助和示例'),
];
export const commandText = (lang,en,ru,de,zh) => ({en,ru,de,zh})[lang] || en;
const gameOnly=new Set(['colors','timer','stopwatch','dnd','language','reset','report']);
export const commandSurfaces=name=>gameOnly.has(name)?['game']:['game','discord','web'];
export const surfaceName=(surface,lang='en')=>({game:commandText(lang,'Game','Игра','Spiel','游戏'),discord:'Discord',web:commandText(lang,'Website','Сайт','Webseite','网站')})[surface];
export function readGameCommand(question) {
  if(typeof question!=='string')return null;
  const q=question.trim()==='67'?'/67':question.trim();
  if(!q.startsWith('/'))return null;
  if ([...q].length > 240 || /[\p{Cc}\p{Cf}]/u.test(q)) return {error:'syntax'};
  const match = /^\/(67|[\p{L}][\p{L}\p{M}\p{N}]*)(?:\s+(.*))?$/iu.exec(q);
  if (!match) return {error:'syntax'};
  const rawName=match[1].normalize('NFC').toLowerCase();
  const alias=commandAlias(rawName),name=alias?.name||rawName;
  const spec = GAME_COMMANDS.find(row=>row.name===name);
  const rawArgs=match[2]?.trim() || '';
  return {name,args:localCommandArguments(name,rawArgs),rawArgs,language:alias?.language||(spec?'':commandNameLanguage(rawName)),spec,error:spec?(name==='67'&&rawArgs?'syntax':''):'unknown'};
}
export function commandDirectory(group='', lang='en', surface='game') {
  group=commandWord('group',group)||group;
  if (group && !['stats','maps','skins','community','tools','chat'].includes(group)) return commandText(lang,
    'Groups: stats, maps, skins, community, tools, chat. /help command','Разделы: статистика, карты, скины, сообщество, инструменты, общение. /помощь команда',
    'Gruppen: statistik, karten, skins, gemeinschaft, werkzeuge, chat. /hilfe Befehl','分类：统计、地图、皮肤、社区、工具、聊天。/帮助 指令');
  const labels={ru:['Статистика','Карты','Скины','Сообщество','Инструменты','Общение'],de:['Statistik','Karten','Skins','Gemeinschaft','Werkzeuge','Chat'],zh:['统计','地图','皮肤','社区','工具','聊天']};
  const groups=['stats','maps','skins','community','tools','chat'];
  return ['stats','maps','skins','community','tools','chat'].filter(g=>!group||g===group).map(g=>
    (labels[lang]?.[groups.indexOf(g)]||g)+': '+GAME_COMMANDS.filter(r=>r.group===g&&!r.hidden&&commandSurfaces(r.name).includes(surface)).map(r=>'/'+localizedCommandName(r.name,lang)).join(' · ')).filter(line=>!line.endsWith(': ')).join('\n')+
    '\n/'+localizedCommandName('help',lang)+' '+commandText(lang,'command','команда','Befehl','指令');
}
export function commandHelp(name='',lang='en') {
  name=name.trim().replace(/^\//u,'').toLowerCase();
  name=commandAlias(name)?.name||name;
  if (!name) return localizeCommandReferences(commandText(lang,
    'Use /cmdlist for commands, /help command for examples. Public: AI Tee: /command; private: /w "AI Tee" /command.',
    'Список: /cmdlist. Примеры: /help команда. Общий чат: AI Tee: /команда; лично: /w "AI Tee" /команда.',
    'Liste: /cmdlist. Beispiele: /help Befehl. Öffentlich: AI Tee: /Befehl; privat: /w "AI Tee" /Befehl.',
    '目录：/cmdlist。示例：/help 指令。公聊：AI Tee: /指令；私聊：/w "AI Tee" /指令。'),lang);
  const spec=GAME_COMMANDS.find(r=>r.name===name);
  if (!spec) return localizeCommandReferences(commandText(lang,'Unknown command. /cmdlist','Неизвестная команда. /cmdlist','Unbekannter Befehl. /cmdlist','未知指令。/cmdlist'),lang);
  const sample={
    rank:'/rank anima · /rank Player Anima',teamrank:'/teamrank anima · /teamrank Player Anima',
    points:'/points · /points Solo · /points Player solo',rankpoints:'/rankpoints · /rankpoints Solo Player · /rankpoints Player solo',teampoints:'/teampoints · /teampoints Player brutal',top:'/top · /top anima · /top5 anima · /top Anima team',teamtop:'/teamtop · /teamtop anima · /teamtop5 anima',
    stats:'/stats · /stats Player',playtime:'/playtime · /playtime Player · /playtime Anima · /playtime Player Anima',
    finishes:'/finishes · /finishes Player Anima',last:'/last · /last Player 5',
    cp:'/cp · /cp me vs Player · /cp Player Anima cp=2-8',
    progress:'/progress · /progress Player solo · /progress solo by Starkiller stars=4',
    activity:'/activity · /activity today · /activity Player 7d · /activity yesterday Player',
    partners:'/partners · /partners Player · /partners ddstats Player',
    clan:'/clan · /clan Player · /clan online Tag · /clan maps Tag · /clan activity Tag',
    map:'/map · /map anima · /map kog "Map Name" · /map project=ddnet category=solo map=Anima',
    mapstats:'/mapstats · /mapstats Anima records · /mapstats Anima teamrank · /mapstats Anima active',
    skin:'/skin · /skin Player · /skin nanami · /skin by +KZ · /skin find witch · /skin colors Player',
    colors:'/colors · /colors Player',
    watch:'/watch ddnet anima · /watch ddfile Anima team · /watch source=ddfile project=kog map="Map Name"',
    maps:'/maps Starkiller solo stars=3 · /maps solo without grenade',
    pick:'/pick solo max=3 · /pick together Player solo · /pick rematch Player · /pick by Starkiller with grenade',
    next:'/next · /more',skip:'/skip',timer:'/timer 5m · /timer status · /timer cancel',
    stopwatch:'/stopwatch start · /stopwatch status · /stopwatch stop',dnd:'/dnd on 30m · /dnd off · /dnd summary',
    language:'/language ru · /language auto',report:'/report - wrong player',cmdlist:'/cmdlist stats',
  }[name]||'';
  let target=['rank','teamrank','playtime','finishes'].includes(name)?commandText(lang,
    'Default: you, current map. Player/map order may be reversed. Names with spaces work without quotes when unambiguous. Explicit: player=Name map=Anima.',
    'По умолчанию: ты и текущая карта. Ник и карту можно менять местами. Пробелы без кавычек допустимы при однозначности. Явно: player=Ник map=Anima.',
    'Standard: du, aktuelle Karte. Spieler/Karte dürfen vertauscht werden. Leerzeichen ohne Anführungszeichen bei eindeutigem Namen. Explizit: player=Name map=Anima.',
    '默认查询自己和当前地图。玩家与地图顺序可互换，名称无歧义时无需引号。也可使用 player=名字 map=Anima。'):'';
  if(name==='cp')target=commandText(lang,
    'Default: your saved run on the current map, not live splits. Two names compare A/B; use vs for names with spaces. cp=2-8 limits the range. map=Anima resolves ambiguity.',
    'По умолчанию: сохранённый забег на текущей карте, не текущая попытка. Два ника — сравнение A/B; «против» разделяет ники с пробелами. кп=2-8 — диапазон. карта=Anima убирает неоднозначность.',
    'Standard: gespeicherter Lauf auf der aktuellen Karte, keine Live-Zeiten. Zwei Namen vergleichen A/B; gegen trennt Namen mit Leerzeichen. cp=2-8 begrenzt den Bereich. karte=Anima bei Mehrdeutigkeit.',
    '默认查询当前地图上自己的已保存跑图分段，而非当前未完成的尝试。两个昵称比较 A/B；有空格时可用 对比 分隔。分段=2-8 限定区间，地图=Anima 指定地图。');
  if(name==='watch')target=commandText(lang,
    'ddnet selects the official viewer; ddfile selects DDFile. KoG/DDROCK select the map project. Default: current map. Rank + Team Rank on the same recording share one link per site.',
    'ddnet — официальный просмотр, ddfile — просмотр на DDFile. KoG/DDROCK — проект карты. По умолчанию текущая карта. Общая запись Rank + Team Rank имеет одну ссылку на сайт.',
    'ddnet wählt den offiziellen Viewer, ddfile DDFile. KoG/DDROCK wählen das Kartenprojekt. Standard: aktuelle Karte. Rank + Team Rank derselben Aufnahme teilen einen Link je Seite.',
    'ddnet 选择官方播放器，ddfile 选择 DDFile。KoG/DDROCK 选择地图项目。默认当前地图。同一录像的 Rank + Team Rank 每个网站仅显示一个链接。');
  if(name==='skin'||name==='colors')target=commandText(lang,
    'Default: yourself. An exact visible nickname selects that player; name/find forces catalog search. Colors come from this server, independently of the skin catalog. Default texture colors have no custom slider code. /next pages search results; reply with a number for a link.',
    'По умолчанию — ты. Точный ник на сервере выбирает игрока; «название» или «найти» включает поиск по каталогу. Цвета читаются с сервера независимо от каталога скинов. У исходных цветов текстуры нет пользовательского кода ползунков. /next — другие результаты; номер — ссылка.',
    'Standard: du selbst. Ein exakter sichtbarer Name wählt den Spieler; name/suche erzwingt Katalogsuche. Farben kommen vom Server, unabhängig vom Skinkatalog. Originaltexturfarben haben keinen benutzerdefinierten Schiebereglercode. /next für weitere Treffer; Zahl für einen Link.',
    '默认查询自己。确切可见昵称选择该玩家；名称/寻找 强制搜索目录。颜色直接读取服务器，与皮肤目录无关。原始纹理颜色没有自定义滑块代码。/next 翻页，回复编号获取链接。');
  if(name==='progress')target=commandText(lang,
    'Default: yourself and the current DDNet catalog. Counts finished, unfinished and missing source data separately. Supports category, by Author, stars/min/max and indexed weapon filters. /next continues categories.',
    'По умолчанию: ты и текущий каталог DDNet. Пройденные, непройденные и карты без данных считаются отдельно. Доступны категория, «от Автор», звёзды, минимум/максимум и фильтры оружия. /next продолжает категории.',
    'Standard: du und der aktuelle DDNet-Katalog. Fertig, offen und fehlende Daten werden getrennt gezählt. Kategorie, von Autor, Sterne, mindestens/höchstens und erfasste Waffenfilter möglich. /next für weitere Kategorien.',
    '默认查询自己和当前 DDNet 目录。已通关、未通关、来源无数据分别统计。支持类别、作者、星级、最低/最高 和已索引的武器条件。/next 查看更多类别。');
  if(name==='activity')target=commandText(lang,
    'Default: yourself, last 7 UTC calendar days including today. Uses DDNet daily whole-hour entries, not lifetime playtime. Missing days are not zero; 0 hours may include shorter activity. /next continues days.',
    'По умолчанию: ты, последние 7 календарных дней UTC с сегодняшним. Используются дневные записи DDNet в целых часах. Отсутствующие дни не считаются нулём; 0 часов может включать меньшую активность. /next продолжает дни.',
    'Standard: du, letzte 7 UTC-Kalendertage einschließlich heute. DDNet-Tageseinträge in ganzen Stunden, keine Gesamtspielzeit. Fehlende Tage sind nicht null; 0 Stunden kann kürzere Aktivität enthalten. /next für weitere Tage.',
    '默认查询自己最近 7 个 UTC 日历日，包含今天。使用 DDNet 每日整小时记录，而非历史总时长。缺失日期不当作零，0 小时也可能有不足一小时的游玩。/next 查看更多日期。');
  if(name==='partners')target=commandText(lang,
    'Default: yourself, DDNet. These are frequent shared finish partners, not a complete contact list. ddstats selects its saved list explicitly. /next continues available entries.',
    'По умолчанию: ты, DDNet. Это частые напарники по совместным финишам, не полный список знакомых. ddstats явно выбирает его список. /next продолжает доступные записи.',
    'Standard: du, DDNet. Häufige gemeinsame Zielpartner, keine vollständige Kontaktliste. ddstats wählt dessen Liste ausdrücklich. /next für weitere Quelleinträge.',
    '默认查询自己，来源为 DDNet。这是常共同通关的队友，不是完整联系人名单。ddstats 显式选择该来源。/next 查看更多来源记录。');
  if(name==='clan')target=commandText(lang,
    'No arguments: your current server tag; a player name selects their visible tag. online/maps/servers/activity use the public DDNet server list. Without a tag, use yours. Online nicknames are not verified membership.',
    'Без аргументов — твой текущий тег; ник — тег видимого игрока. онлайн/карты/серверы/активность используют публичный список серверов DDNet. Без тега берётся твой. Ники онлайн не подтверждают членство в клане.',
    'Ohne Argumente: dein aktuelles Tag; Spielername: sichtbares Tag des Spielers. online/karten/server/aktivität nutzen die öffentliche DDNet-Serverliste, ohne Tag dein eigenes. Online-Namen bestätigen keine Mitgliedschaft.',
    '无参数时查询自己的当前标签，玩家昵称查询可见玩家标签。在线/地图/服务器/活跃 使用公开 DDNet 服务器列表，未指定标签时使用自己的标签。在线昵称不代表已核实成员身份。');
  if(name==='map'||name==='mapstats')target=commandText(lang,
    'Default: current map. Exact spelling is preferred, otherwise a unique case-insensitive match. Add project/category if ambiguous. Mapstats metrics: records, teamrank, finishes, finishers, average, first, last, most, biggest, active, hours, median, demos.',
    'По умолчанию — текущая карта. Точное написание имеет приоритет, иначе ищется однозначное совпадение без учёта регистра. При неоднозначности укажи проект/категорию.',
    'Standard: aktuelle Karte. Exakte Schreibweise zuerst, sonst eindeutiger Treffer ohne Groß-/Kleinschreibung. Bei Mehrdeutigkeit Projekt/Kategorie angeben.',
    '默认当前地图。优先精确拼写，否则使用唯一的不区分大小写匹配。有歧义时指定项目/类别。');
  if(name==='mapstats')target+='\n'+commandText(lang,
    'Metrics: records, teamrank, finishes, finishers, average, first, last, most, biggest, active, hours, median, demos.',
    'Показатели: рекорды, тимранг, финиши, финишировавшие, среднее, первый, последний, больше всего финишей, самая большая команда, активные, часы, медиана, демо.',
    'Werte: rekorde, teamrang, abschlüsse, spieler, durchschnitt, zuerst, zuletzt, meiste abschlüsse, größtes team, aktiv, stunden, median, demos.',
    '指标：纪录、团队排名、通关次数、通关人数、平均、首次、最近、最多通关、最大队伍、时长排名、总时长、中位数、录像。');
  if(name==='maps'||name==='pick')target=commandText(lang,
    'Combine author, category, stars/min/max and indexed weapon filters. /next continues; /skip excludes a pick. Unfinished/together/rematch use saved DDNet finishes.',
    'Объединяй автора, категорию, звёзды, минимум/максимум и фильтры оружия. /next — продолжение; /skip — исключить вариант подбора. Непройденные/вместе/реванш используют сохранённые финиши DDNet.',
    'Autor, Kategorie, Sterne, mindestens/höchstens und erfasste Waffen kombinieren. /next blättert; /skip überspringt eine Auswahl. Offen/gemeinsam/revanche nutzen gespeicherte DDNet-Abschlüsse.',
    '可组合作者、类别、星级、最低/最高及已索引的武器条件。/next 翻页；/skip 排除推荐。未通关/一起/复赛使用已保存 DDNet 通关记录。');
  if(lang!=='en')target=target
    .replace(/player=Ник map=Anima/gu,'игрок=Ник карта=Anima')
    .replace(/player=Name map=Anima/gu,'spieler=Name karte=Anima')
    .replace(/player=名字 map=Anima/gu,'玩家=名字 地图=Anima');
  if(name==='top'||name==='teamtop')target=commandText(lang,'Game: current map by default. Discord/website: add a map name. /top5 is an alias of /top; /teamtop5 is an alias of /teamtop.','В игре — текущая карта по умолчанию. В Discord и на сайте укажи карту. /top5 = /top; /teamtop5 = /teamtop.','Im Spiel gilt ohne Angabe die aktuelle Karte. In Discord und auf der Webseite ist ein Kartenname erforderlich. /top5 = /top; /teamtop5 = /teamtop.','游戏内默认查询当前地图；Discord 和网站中需指定地图。/top5 = /top；/teamtop5 = /teamtop。');
  if(['points','rankpoints','teampoints'].includes(name))target=commandText(lang,'Without a nickname: you. Category and nickname may be in either order. Omit category for global points.','Без ника — ты. Категорию и ник можно указать в любом порядке. Без категории — общие очки.','Ohne Namen: du. Kategorie und Name können in beliebiger Reihenfolge stehen. Ohne Kategorie: globale Punkte.','未指定昵称时查询自己。类别和昵称可按任意顺序输入，省略类别则查询总积分。');
  const result=localizeCommandReferences([commandUsage(spec,lang),spec.text[lang]||spec.text.en,commandSamples(name,lang,sample),target].filter(Boolean).join('\n'),lang);
  return result+(lang==='en'?'':'\n'+commandText(lang,'','Английская команда: /','Englischer Befehl: /','英文指令：/')+name);
}
export function commandError(command,lang='en') {
  return localizeCommandReferences(command?.error==='unknown'?commandText(lang,
    'Unknown command /'+command.name+'. Use /cmdlist or /help command.',
    'Неизвестная команда /'+command.name+'. Список: /cmdlist; справка: /help команда.',
    'Unbekannter Befehl /'+command.name+'. /cmdlist oder /help Befehl.',
    '未知指令 /'+command.name+'。请用 /cmdlist 或 /help 指令。'):
    commandText(lang,'Invalid command. /help','Ошибка в команде. /help','Ungültiger Befehl. /help','指令格式错误。/help'),lang);
}

// Connection-local identity is the slot AND exact nickname, never a global language.
// A reused slot or renamed player must not inherit a previous player's setting.
export function createCommandLanguages() {
  const entries=new Map();
  const valid=(id,name)=>Number.isInteger(id)&&id>=0&&id<128&&typeof name==='string'&&Boolean(name);
  return {
    get(id,name,fallback='en',command) {
      const entry=entries.get(id);
      if(entry&&entry.name!==name)entries.delete(id);
      // AUTO follows the command being sent, independently of launcher UI or
      // any earlier natural-language message. English names are language-neutral
      // only when the player explicitly selected a reply language.
      return command?.language || (entry?.name===name?entry.language:command?'en':fallback);
    },
    set(id,name,language) {
      if(!valid(id,name)||!['en','ru','de','zh','auto'].includes(language))return false;
      if(language==='auto')entries.delete(id);else entries.set(id,{name,language});
      return true;
    },
    prune(players) {for(const [id,entry] of entries)if(players.get(id)!==entry.name)entries.delete(id);},
  };
}
