// Exact vocabulary, shared by the site, game API and desktop launcher.
const names = {
  ru: 'ранг тимранг ранкпоинты тимпоинты статистика плейтайм финиши последние чекпоинты прогресс активность напарники клан скин цвета смотреть карта статкарты карты подбор дальше пропустить таймер секундомер небеспокоить язык ещё сброс репорт оботе команды помощь',
  de: 'rang teamrang rangpunkte teampunkte statistik spielzeit abschlüsse zuletzt zwischenzeiten fortschritt aktivität partner clan skin farben ansehen karte kartenstatistik karten auswahl weiter überspringen timer stoppuhr ruhe sprache mehr zurücksetzen melden über befehle hilfe',
  zh: '排名 团队排名 排名积分 团队积分 统计 时长 通关 最近通关 分段 进度 活跃 队友 战队 皮肤 颜色 观看 地图 地图统计 地图列表 推荐 下一页 跳过 计时器 秒表 勿扰 语言 更多 重置 反馈 关于 命令 帮助',
};
const canonical = 'rank teamrank rankpoints teampoints stats playtime finishes last cp progress activity partners clan skin colors watch map mapstats maps pick next skip timer stopwatch dnd language more reset report about cmdlist help'.split(' ');
const extra={ru:{points:'очки',top:'топ',teamtop:'тимтоп','67':'67'},de:{points:'punkte',top:'top',teamtop:'teamtop','67':'67'},zh:{points:'积分',top:'前五',teamtop:'团队前五','67':'67'}};
for(const [lang,rows] of Object.entries({"ru": {"wiki": "вики", "bind": "бинд", "version": "версия", "news": "новости", "streams": "стримы", "developers": "разработчики", "files": "файлы", "updates": "обновления"}, "de": {"wiki": "wiki", "bind": "belegung", "version": "version", "news": "neuigkeiten", "streams": "streams", "developers": "entwickler", "files": "dateien", "updates": "änderungen"}, "zh": {"wiki": "百科", "bind": "绑定", "version": "版本", "news": "新闻", "streams": "直播", "developers": "开发者", "files": "文件", "updates": "更新记录"}}))Object.assign(extra[lang],rows);
const primary = Object.fromEntries(Object.entries(names).map(([lang, value]) => [lang, Object.fromEntries(canonical.map((name, i) => [name, value.split(' ')[i]]))]));
for(const lang of Object.keys(extra))Object.assign(primary[lang],extra[lang]);
const aliases = new Map([...canonical,'points','top','teamtop','67',"wiki","bind","version","news","streams","developers","files","updates"].map(name => [name, {name, language:''}]));
for (const [language, rows] of Object.entries(primary)) for (const [name, alias] of Object.entries(rows)) {
  if (!aliases.has(alias)) aliases.set(alias, {name, language});
}
for (const [alias,name,language] of [
  ['поинты','points','ru'],['топ5','top','ru'],['top5','top',''],['teamtop5','teamtop',''],['teamrankpoints','teampoints',''],['топкоманд','teamtop','ru'],['топтим','teamtop','ru'],['teamtopfive','teamtop',''],['pt','playtime',''],['commands','cmdlist',''],['еще','more','ru'],
  ['очкиранга','rankpoints','ru'],['очкитимранга','teampoints','ru'],['о','about','ru'],
  ['abschluesse','finishes','de'],['aktivitaet','activity','de'],['ueberspringen','skip','de'],
  ['zuruecksetzen','reset','de'],['ueber','about','de'],['指令','cmdlist','zh'],
]) aliases.set(alias,{name,language});
export const localizedCommandName = (name,lang='en') => primary[lang]?.[name] || name;
export const commandAlias = value => aliases.get(String(value).normalize('NFC').toLowerCase());
export const commandNameLanguage = value => /\p{Script=Cyrillic}/u.test(value)?'ru':/\p{Script=Han}/u.test(value)?'zh':/[äöüß]/iu.test(value)?'de':'';
const vocabulary = {
  language:{en:'en english английский englisch 英语 英文',ru:'ru russian русский russisch 俄语 俄文',de:'de german немецкий deutsch 德语 德文',zh:'zh cn chinese китайский chinesisch 中文 简体中文',auto:'auto авто автоматически automatisch 自动'},
  group:{stats:'stats статистика statistik 统计',maps:'maps карты karten 地图',skins:'skins скины 皮肤',community:'community сообщество gemeinschaft 社区',tools:'tools инструменты werkzeuge 工具',chat:'chat общение 聊天'},
  action:{start:'start старт запустить starten 启动 开始',stop:'stop стоп остановить stoppen 停止',status:'status статус состояние 状态',cancel:'cancel отмена отменить abbrechen 取消',on:'on вкл включить an 开启',off:'off выкл выключить aus 关闭',summary:'summary сводка zusammenfassung 摘要'},
  clan:{online:'online онлайн участники members 在线 成员',maps:'maps where карты где karten wo 地图',servers:'servers серверы server 服务器',activity:'activity активность aktivität aktivitaet 活跃'},
  pick:{unfinished:'unfinished непройденные непройденное offen 未通关',together:'together вместе gemeinsam 一起',rematch:'rematch реванш revanche 复赛'},
  board:{rank:'rank ранг rang 排名',team:'team teamrank тимранг командный teamrang 团队 团队排名'},
  source:{ddnet:'ddnet official официальный offiziell 官方',ddfile:'ddfile',ddstats:'ddstats'},
  category:{solo:'solo соло einzel 单人',race:'race рейс rennen 竞速',dummy:'dummy дамми 双控',novice:'novice новичок новички anfänger anfaenger 新手',moderate:'moderate умеренный mittel 中等',brutal:'brutal брутал 残酷',insane:'insane инсейн безумный wahnsinnig 疯狂',oldschool:'oldschool олдскул 经典',fun:'fun фан spaß spass 趣味',event:'event событие 活动',easy:'easy лёгкий легкий leicht 简单',hard:'hard сложный schwer 困难',extreme:'extreme экстрим экстремальный extrem 极难'},
  field:{player:'player игрок ник spieler 玩家',map:'map карта karte 地图',cp:'cp кп отсечки zwischenzeiten 分段',source:'source источник quelle 来源',project:'project проект projekt 项目',category:'category категория kategorie 类别',author:'author автор autor 作者',stars:'stars звезды звёзды sterne 星级',min:'min минимум mindestens 最低',max:'max максимум höchstens hoechstens 最高',metric:'metric показатель метрика wert 指标'},
  metric:{overview:'overview summary обзор zusammenfassung 概览',records:'records rank ranks рекорды ранг rekord rekorde rang 纪录',teamrank:'team teamrank тимранг teamrang 团队排名',finishes:'finishes финиши abschlüsse abschluesse 通关次数',finishers:'finishers финишировавшие spieler 通关人数',average:'average среднее durchschnitt 平均',first:'first первый zuerst 首次',last:'last последний zuletzt 最近',most:'most maxfinishes häufigste haeufigste 最多通关',biggest:'biggest 最大队伍',active:'active playtime активные плейтайм aktiv 时长排名',hours:'hours часы stunden 总时长',median:'median медиана 中位数',demos:'demos демо 录像'},
};
const words = Object.fromEntries(Object.entries(vocabulary).map(([kind, entries]) => [kind, new Map(Object.entries(entries).flatMap(([value, text]) => text.split(' ').map(word => [word.toLowerCase(),value])))]));
for(const [phrase,value] of [['больше всего финишей','most'],['самая большая команда','biggest'],['meiste abschlüsse','most'],['meiste abschluesse','most'],['größtes team','biggest'],['groesstes team','biggest']])words.metric.set(phrase,value);
export const commandWord = (kind,value) => words[kind]?.get(String(value).normalize('NFC').toLowerCase()) || '';
export const isSelfWord = value => /^(?:me|myself|я|меня|себя|ich|mich|我|自己)$/iu.test(value);
export const isByWord = value => /^(?:by|from|от|автор|von|autor|作者)$/iu.test(value);
export const isVsWord = value => /^(?:vs|versus|против|gegen|对比|与)$/iu.test(value);

// Local actions contain no entity names. Entity-bearing arguments are interpreted
// by each command's grammar instead of replacing words inside nicknames/maps.
export function localCommandArguments(name,args) {
  if(name==='language')return commandWord('language',args.trim()) || args;
  if(!['timer','stopwatch','dnd'].includes(name))return args;
  return args.trim().split(/\s+/u).map(word=>commandWord('action',word)||word).join(' ')
    .replace(/(^|\s)(\d+)\s*(?:мин(?:ут[аы]?)?|min(?:ute[sn]?|uten|s)?|分钟)(?=$|\s)/giu,'$1$2m')
    .replace(/(^|\s)(\d+)\s*(?:с|сек(?:унд[аы]?)?|sec(?:ond[sn]?|s)?|sek(?:unden)?|秒)(?=$|\s)/giu,'$1$2s');
}

const tails = {
  ru:{rank:'[ник] [карта]',teamrank:'[ник] [карта]',rankpoints:'[ник]',teampoints:'[ник]',stats:'[ник]',playtime:'[ник] [карта]',finishes:'[ник] [карта]',last:'[ник] [1–10]',cp:'[ник] [против ник] [карта] [кп=1–25]',progress:'[ник] [категория] [от автор]',activity:'[ник] [сегодня|вчера|1–365д]',partners:'[ник] [ddnet|ddstats]',clan:'[ник] | онлайн|карты|серверы|активность [тег]',skin:'[ник|название|описание|от автор]',colors:'[ник]',watch:'[ddnet|ddfile] [карта] [ранг|тимранг]',map:'[проект] [карта]',mapstats:'[карта] [показатель]',maps:'[автор] [категория] [3 звезды]',pick:'[непройденные|вместе ник|реванш ник] [условия]',next:'',skip:'[номер скина]',timer:'5мин | статус | отмена',stopwatch:'старт | статус | стоп',dnd:'вкл [30мин] | выкл | статус | сводка',language:'русский | английский | немецкий | китайский | авто',more:'',reset:'',report:'[причина]',about:'',cmdlist:'[статистика|карты|скины|сообщество|инструменты|общение]',help:'[команда]'},
  de:{rank:'[Spieler] [Karte]',teamrank:'[Spieler] [Karte]',rankpoints:'[Spieler]',teampoints:'[Spieler]',stats:'[Spieler]',playtime:'[Spieler] [Karte]',finishes:'[Spieler] [Karte]',last:'[Spieler] [1–10]',cp:'[Spieler] [gegen Spieler] [Karte] [cp=1–25]',progress:'[Spieler] [Kategorie] [von Autor]',activity:'[Spieler] [heute|gestern|1–365tage]',partners:'[Spieler] [ddnet|ddstats]',clan:'[Spieler] | online|karten|server|aktivität [Tag]',skin:'[Spieler|Name|Beschreibung|von Autor]',colors:'[Spieler]',watch:'[ddnet|ddfile] [Karte] [rang|teamrang]',map:'[Projekt] [Karte]',mapstats:'[Karte] [Wert]',maps:'[Autor] [Kategorie] [3 Sterne]',pick:'[offen|gemeinsam Spieler|revanche Spieler] [Filter]',next:'',skip:'[Skin-Nummer]',timer:'5min | status | abbrechen',stopwatch:'starten | status | stoppen',dnd:'an [30min] | aus | status | zusammenfassung',language:'deutsch | englisch | russisch | chinesisch | automatisch',more:'',reset:'',report:'[Grund]',about:'',cmdlist:'[statistik|karten|skins|gemeinschaft|werkzeuge|chat]',help:'[Befehl]'},
  zh:{rank:'[昵称] [地图]',teamrank:'[昵称] [地图]',rankpoints:'[昵称]',teampoints:'[昵称]',stats:'[昵称]',playtime:'[昵称] [地图]',finishes:'[昵称] [地图]',last:'[昵称] [1–10]',cp:'[昵称] [对比 昵称] [地图] [分段=1–25]',progress:'[昵称] [类别] [作者 名称]',activity:'[昵称] [今天|昨天|1–365天]',partners:'[昵称] [ddnet|ddstats]',clan:'[昵称] | 在线|地图|服务器|活跃 [标签]',skin:'[昵称|名称|描述|作者 名称]',colors:'[昵称]',watch:'[ddnet|ddfile] [地图] [排名|团队排名]',map:'[项目] [地图]',mapstats:'[地图] [指标]',maps:'[作者] [类别] [3 星]',pick:'[未通关|一起 昵称|复赛 昵称] [条件]',next:'',skip:'[皮肤编号]',timer:'5分钟 | 状态 | 取消',stopwatch:'开始 | 状态 | 停止',dnd:'开启 [30分钟] | 关闭 | 状态 | 摘要',language:'中文 | 英语 | 俄语 | 德语 | 自动',more:'',reset:'',report:'[原因]',about:'',cmdlist:'[统计|地图|皮肤|社区|工具|聊天]',help:'[指令]'},
};
for(const [lang,rows] of Object.entries({ru:{points:'[ник] [категория]',rankpoints:'[ник] [категория]',teampoints:'[ник] [категория]',top:'[карта] [ранг|командный]',teamtop:'[карта]','67':''},de:{points:'[Spieler] [Kategorie]',rankpoints:'[Spieler] [Kategorie]',teampoints:'[Spieler] [Kategorie]',top:'[Karte] [rang|team]',teamtop:'[Karte]','67':''},zh:{points:'[昵称] [类别]',rankpoints:'[昵称] [类别]',teampoints:'[昵称] [类别]',top:'[地图] [排名|团队]',teamtop:'[地图]','67':''}}))Object.assign(tails[lang],rows);
for(const [lang,rows] of Object.entries({"ru": {"wiki": "вопрос", "bind": "действие", "version": "[ddnet|tclient|bestclient|frametee]", "news": "[ddnet|ddfile] [тема]", "streams": "[сейчас|все]", "developers": "[ddnet|tclient|bestclient|frametee]", "files": "[ник]", "updates": "[ник] [teehistorian|файлы]"}, "de": {"wiki": "Frage", "bind": "Aktion", "version": "[ddnet|tclient|bestclient|frametee]", "news": "[ddnet|ddfile] [Thema]", "streams": "[live|alle]", "developers": "[ddnet|tclient|bestclient|frametee]", "files": "[Spieler]", "updates": "[Spieler] [teehistorian|dateien]"}, "zh": {"wiki": "问题", "bind": "功能", "version": "[ddnet|tclient|bestclient|frametee]", "news": "[ddnet|ddfile] [主题]", "streams": "[在线|全部]", "developers": "[ddnet|tclient|bestclient|frametee]", "files": "[昵称]", "updates": "[昵称] [teehistorian|文件]"}}))Object.assign(tails[lang],rows);
export const commandUsage = (spec,lang='en') => tails[lang] ? ('/'+localizedCommandName(spec.name,lang)+' '+tails[lang][spec.name]).trim() : spec.usage;
export function localizeCommandReferences(text,lang) {
  return text.replace(/\/([a-z]+)(?=$|[\s.,;:·、。]|\[)/giu,(all,name)=>aliases.has(name.toLowerCase())?'/'+localizedCommandName(aliases.get(name.toLowerCase()).name,lang):all);
}
const examples = {
  ru:{cp:' · я против Player · Player Anima кп=2-8',progress:' · Player соло · соло от Starkiller 4 звезды',activity:' · сегодня · Player 7д · вчера Player',clan:' · Player · онлайн Tag · карты Tag · активность Tag',skin:' · Player · nanami · от +KZ · найти ведьма · цвета Player',watch:' ddnet anima · ddfile Anima тимранг',maps:' Starkiller соло 3 звезды · соло без grenade',pick:' соло максимум=3 · вместе Player соло · реванш Player · от Starkiller с grenade',timer:' 5мин · статус · отмена',stopwatch:' старт · статус · стоп',dnd:' вкл 30мин · выкл · сводка',language:' русский · авто',mapstats:' · Anima рекорды · Anima тимранг · Anima активные',cmdlist:' статистика'},
  de:{cp:' · ich gegen Player · Player Anima cp=2-8',progress:' · Player solo · solo von Starkiller 4 Sterne',activity:' · heute · Player 7tage · gestern Player',clan:' · Player · online Tag · karten Tag · aktivität Tag',skin:' · Player · nanami · von +KZ · suche Hexe · farben Player',watch:' ddnet anima · ddfile Anima teamrang',maps:' Starkiller solo 3 Sterne · solo ohne grenade',pick:' solo höchstens=3 · gemeinsam Player solo · revanche Player · von Starkiller mit grenade',timer:' 5min · status · abbrechen',stopwatch:' starten · status · stoppen',dnd:' an 30min · aus · zusammenfassung',language:' deutsch · automatisch',mapstats:' · Anima rekorde · Anima teamrang · Anima aktiv',cmdlist:' statistik'},
  zh:{cp:' · 我 对比 Player · Player Anima 分段=2-8',progress:' · Player 单人 · 单人 作者 Starkiller 4 星',activity:' · 今天 · Player 7天 · 昨天 Player',clan:' · Player · 在线 Tag · 地图 Tag · 活跃 Tag',skin:' · Player · nanami · 作者 +KZ · 寻找 女巫 · 颜色 Player',watch:' ddnet anima · ddfile Anima 团队排名',maps:' Starkiller 单人 3 星 · 单人 没有 grenade',pick:' 单人 最高=3 · 一起 Player 单人 · 复赛 Player · 作者 Starkiller 有 grenade',timer:' 5分钟 · 状态 · 取消',stopwatch:' 开始 · 状态 · 停止',dnd:' 开启 30分钟 · 关闭 · 摘要',language:' 中文 · 自动',mapstats:' · Anima 纪录 · Anima 团队排名 · Anima 时长排名',cmdlist:' 统计'},
};
export function commandSamples(name,lang,fallback='') {
  const value=examples[lang]?.[name];
  if(value!==undefined)return value.split(' · ').map(part=>'/'+localizedCommandName(name,lang)+(part?' '+part.trim():'')).join(' · ');
  return localizeCommandReferences(fallback,lang);
}
