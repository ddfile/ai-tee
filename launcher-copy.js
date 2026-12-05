const keys = ['server','password','optional','nickname','code','member','getCode','guests','guestHint','connect','disconnect','chat','nicknameHint','guestNames','badCode','badGuests','check','download','checking','latest','failed','ready','downloading'];
const strings = {
 en: ['DDNet server','Server password','optional','Your in-game name','DDFile access code','Member required','Get code','Guest nicknames','optional, comma-separated, up to 8','Connect','Disconnect','in public chat','For auto-disconnect','Exact in-game nicknames','Paste only the access code.','Enter up to 8 guest nicknames of at most 32 characters each.','Check for updates','Install update','Checking…','Up to date','Update check failed','Ready to connect','Downloading…'],
 de: ['DDNet-Server','Serverpasswort','optional','Dein Spielername','DDFile-Zugangscode','Member erforderlich','Code holen','Gast-Nicknamen','optional, bis zu 8, per Komma trennen','Verbinden','Trennen','im öffentlichen Chat','Für automatische Trennung','Exakte Spielernamen','Füge nur den Zugangscode ein.','Bis zu 8 Gastnamen mit je höchstens 32 Zeichen.','Nach Updates suchen','Update installieren','Suche läuft…','Auf dem neuesten Stand','Updateprüfung fehlgeschlagen','Bereit zum Verbinden','Download läuft…'],
 ru: ['Сервер DDNet','Пароль сервера','необязательно','Твой игровой ник','Код доступа DDFile','нужна роль Member','Получить код','Гостевые ники','до 8 через запятую','Подключить','Отключить','в общем чате','Для автоотключения','Точные игровые ники','Вставь только код доступа.','Введи до 8 гостевых ников, до 32 символов каждый.','Проверить обновления','Установить обновление','Проверяем…','Установлена последняя версия','Не удалось проверить обновления','Готов к подключению','Скачиваем…'],
 zh: ['DDNet 服务器','服务器密码','选填','你的游戏昵称','DDFile 访问码','需要 Member 角色','获取访问码','访客昵称','选填，最多 8 个，以逗号分隔','连接','断开','在公共聊天中','用于自动断开','准确的游戏昵称','请仅粘贴访问码。','最多输入 8 个访客昵称，每个最多 32 个字符。','检查更新','安装更新','正在检查…','已是最新版本','检查更新失败','可以连接','正在下载…'],
};
export const labels = Object.fromEntries(Object.entries(strings).map(([lang, values]) => [lang, Object.fromEntries(keys.map((key, index) => [key, values[index]]))]));

export const liveCopy = {
  en: {
    idle:'Ready to prepare LIVE', starting:'Starting the helper…', waiting:'Waiting for a recording', ready:'Recording ready', stopping:'Stopping the helper…', error:'LIVE helper needs attention',
    idleHint:'Start the helper and join a map to prepare your demo.', waitingHint:'Join a map with automatic demo recording enabled.', readyHint:'Keep the launcher open while streaming.',
    folder:'LIVE folder', open:'Open', settings:'Recording and folder settings', chooseFolder:'Change LIVE folder', chooseSource:'Choose recording folder', resetSource:'Auto-detect', autoSource:'Detects the active DDNet or Teeworlds recording folder.',
    start:'Start helper', stop:'Stop helper', account:'Open LIVE controls', browser:'Start and stop the broadcast in your DDFile account.', guide:'Guide',
    sourceMissing:'Recording folder not found. Join a map or select the demos/auto folder.', folderRestricted:'Choose a regular folder outside AppData and Windows system folders.',
    folderOverlap:'Choose a LIVE folder outside the recording folder.', folderInvalid:'Could not open or save this folder.', folderInUse:'Another helper is using this LIVE folder.', helperFailed:'The helper stopped. Check the folders and try again.', heartbeatDelayed:'The helper is taking longer to respond.',
  },
  ru: {
    idle:'Готов к подготовке эфира', starting:'Запускаю помощник…', waiting:'Жду запись игры', ready:'Запись готова к эфиру', stopping:'Останавливаю помощник…', error:'Не удалось подготовить эфир',
    idleHint:'Запусти помощник и зайди на карту, чтобы подготовить демо.', waitingHint:'Зайди на карту с включённой автозаписью демо.', readyHint:'Оставь лаунчер открытым во время эфира.',
    folder:'Папка LIVE', open:'Открыть', settings:'Настройки записи и папки', chooseFolder:'Изменить папку LIVE', chooseSource:'Выбрать папку записей', resetSource:'Автовыбор', autoSource:'Автовыбор папки записей DDNet или Teeworlds.',
    start:'Запустить помощник', stop:'Остановить помощник', account:'Управление эфиром', browser:'Запуск и остановка эфира — в аккаунте DDFile.', guide:'Инструкция',
    sourceMissing:'Папка записей не найдена. Зайди на карту или выбери папку demos/auto.', folderRestricted:'Выбери обычную папку вне AppData и системных папок Windows.',
    folderOverlap:'Выбери папку LIVE отдельно от папки записей.', folderInvalid:'Не удалось открыть или сохранить папку.', folderInUse:'Эту папку LIVE уже использует другой помощник.', helperFailed:'Помощник остановился. Проверь папки и попробуй снова.', heartbeatDelayed:'Помощник отвечает дольше обычного.',
  },
  de: {
    idle:'Bereit für LIVE', starting:'Helfer startet…', waiting:'Warte auf eine Aufnahme', ready:'Aufnahme bereit', stopping:'Helfer wird beendet…', error:'LIVE-Helfer braucht Aufmerksamkeit',
    idleHint:'Starte den Helfer und betritt eine Map, um die Demo vorzubereiten.', waitingHint:'Betritt eine Map mit aktivierter automatischer Demoaufnahme.', readyHint:'Lass den Launcher während des Streams offen.',
    folder:'LIVE-Ordner', open:'Öffnen', settings:'Aufnahme- und Ordnereinstellungen', chooseFolder:'LIVE-Ordner ändern', chooseSource:'Aufnahmeordner auswählen', resetSource:'Automatisch', autoSource:'Erkennt den aktiven DDNet- oder Teeworlds-Aufnahmeordner.',
    start:'Helfer starten', stop:'Helfer beenden', account:'LIVE-Steuerung öffnen', browser:'Starte und beende den Stream in deinem DDFile-Konto.', guide:'Anleitung',
    sourceMissing:'Aufnahmeordner fehlt. Betritt eine Map oder wähle demos/auto.', folderRestricted:'Wähle einen Ordner außerhalb von AppData und Windows-Systemordnern.',
    folderOverlap:'Wähle einen separaten LIVE-Ordner.', folderInvalid:'Ordner konnte nicht geöffnet oder gespeichert werden.', folderInUse:'Ein anderer Helfer verwendet diesen LIVE-Ordner.', helperFailed:'Der Helfer wurde beendet. Prüfe die Ordner und versuche es erneut.', heartbeatDelayed:'Der Helfer braucht länger als gewöhnlich.',
  },
  zh: {
    idle:'可以准备直播', starting:'正在启动助手…', waiting:'正在等待游戏录像', ready:'录像已就绪', stopping:'正在停止助手…', error:'直播助手遇到问题',
    idleHint:'启动助手并进入地图以准备录像。', waitingHint:'请开启自动录像并进入地图。', readyHint:'直播期间请保持启动器打开。',
    folder:'直播文件夹', open:'打开', settings:'录像与文件夹设置', chooseFolder:'更改直播文件夹', chooseSource:'选择录像文件夹', resetSource:'自动检测', autoSource:'自动检测正在使用的 DDNet 或 Teeworlds 录像文件夹。',
    start:'启动助手', stop:'停止助手', account:'打开直播控制', browser:'请在 DDFile 账号页面开始或停止直播。', guide:'指南',
    sourceMissing:'找不到录像文件夹。请进入地图或手动选择 demos/auto。', folderRestricted:'请选择 AppData 和 Windows 系统目录以外的普通文件夹。',
    folderOverlap:'直播文件夹和录像文件夹需要分开。', folderInvalid:'无法打开或保存文件夹。', folderInUse:'另一个助手正在使用此直播文件夹。', helperFailed:'助手已停止。请检查文件夹后重试。', heartbeatDelayed:'助手响应较慢。',
  },
};

export const kogCopy = {
 en: { title: 'KoG login', code: 'In-game login code', hint: 'Use the code from Ingame login on kog.tw. Enter it again each time you start AI Tee.', ready: 'KoG spectating' },
 de: { title: 'KoG-Anmeldung', code: 'Anmeldecode im Spiel', hint: 'Verwende den Code unter „Ingame login“ auf kog.tw. Gib ihn bei jedem Start von AI Tee erneut ein.', ready: 'KoG-Zuschauermodus' },
 ru: { title: 'Вход в KoG', code: 'Код входа в игре', hint: 'Возьми код из раздела Ingame login на kog.tw. Вводи его при каждом запуске AI Tee.', ready: 'KoG · в наблюдателях' },
 zh: { title: 'KoG 登录', code: '游戏内登录码', hint: '使用 kog.tw 的 Ingame login 生成的登录码。每次启动 AI Tee 时都需要重新输入。', ready: 'KoG 旁观中' },
};

export const connectionSummaryCopy = {
 en: { game: 'DDNet connected', replyWorking: 'DDFile replying', replyNotChecked: 'DDFile replies unchecked', replyUnavailable: 'DDFile replies unavailable', renewalDelayed: 'DDFile renewal delayed' },
 ru: { game: 'DDNet подключён', replyWorking: 'DDFile отвечает', replyNotChecked: 'Ответы DDFile не проверены', replyUnavailable: 'Ответы DDFile недоступны', renewalDelayed: 'Сбой продления DDFile' },
 de: { game: 'DDNet verbunden', replyWorking: 'DDFile antwortet', replyNotChecked: 'DDFile-Antwort ungeprüft', replyUnavailable: 'DDFile-Antworten nicht verfügbar', renewalDelayed: 'DDFile-Verlängerung verzögert' },
 zh: { game: 'DDNet 已连接', replyWorking: 'DDFile 可回复', replyNotChecked: 'DDFile 回复未验证', replyUnavailable: 'DDFile 暂无法回复', renewalDelayed: 'DDFile 续期延迟' },
};

export const connectionCopy = {
 en: {
  check: 'Check connection', close: 'Close', pending: 'Checking DDNet and DDFile…', failed: 'Could not complete the check.',
  disclaimer: 'The DDFile check does not send a question or run the AI model.',
  target: 'Server setup', connection: 'DDNet', access: 'DDFile access', renewal: 'Session renewal', reply: 'Answer endpoint',
  addressReady: 'Server address is valid', invalidAddress: 'Enter a valid server address',
  logReady: 'DDNet log is readable', missingLog: 'Select a readable DDNet log', missingNickname: 'Enter your in-game name',
  connected: 'AI Tee is connected', connecting: 'Connecting', waitingForGame: 'Waiting for a server in the log', disconnected: 'AI Tee is disconnected',
  noCode: 'Enter an access code to verify it', malformedCode: 'Paste only the access code', accessPending: 'Authorizing the session',
  accessValid: 'Verified', accessDenied: 'Code invalid or access denied', sessionExpired: 'Session expired or ended', accessUnknown: 'Could not verify access',
  renewalNotRun: 'No active session', renewalPending: 'First renewal pending', renewalDelayed: 'Last renewal failed', renewalSucceeded: 'Last renewal succeeded',
  replyReady: 'Reply service preflight passed', replyUnavailable: 'DDFile service unavailable', replyNotChecked: 'Not checked',
 },
 de: {
  check: 'Verbindung prüfen', close: 'Schließen', pending: 'DDNet und DDFile werden geprüft…', failed: 'Die Prüfung konnte nicht abgeschlossen werden.',
  disclaimer: 'Die DDFile-Prüfung sendet keine Frage und startet kein KI-Modell.',
  target: 'Server-Einstellungen', connection: 'DDNet', access: 'DDFile-Zugang', renewal: 'Sitzungsverlängerung', reply: 'Antwortdienst',
  addressReady: 'Serveradresse ist gültig', invalidAddress: 'Gültige Serveradresse eingeben',
  logReady: 'DDNet-Log ist lesbar', missingLog: 'Lesbares DDNet-Log auswählen', missingNickname: 'Spielernamen eingeben',
  connected: 'AI Tee ist verbunden', connecting: 'Verbindungsaufbau', waitingForGame: 'Wartet auf Server im Log', disconnected: 'AI Tee ist getrennt',
  noCode: 'Zur Prüfung einen Zugangscode eingeben', malformedCode: 'Nur den Zugangscode einfügen', accessPending: 'Sitzung wird autorisiert',
  accessValid: 'Bestätigt', accessDenied: 'Code ungültig oder Zugriff verweigert', sessionExpired: 'Sitzung abgelaufen oder beendet', accessUnknown: 'Zugang nicht überprüfbar',
  renewalNotRun: 'Keine aktive Sitzung', renewalPending: 'Erste Verlängerung steht aus', renewalDelayed: 'Letzte Verlängerung fehlgeschlagen', renewalSucceeded: 'Letzte Verlängerung erfolgreich',
  replyReady: 'Vorprüfung bestanden', replyUnavailable: 'DDFile-Dienst nicht verfügbar', replyNotChecked: 'Nicht geprüft',
 },
 ru: {
  check: 'Проверить подключение', close: 'Закрыть', pending: 'Проверяем DDNet и DDFile…', failed: 'Не удалось завершить проверку.',
  disclaimer: 'Проверка DDFile не отправляет вопрос и не запускает модель ИИ.',
  target: 'Настройка сервера', connection: 'DDNet', access: 'Доступ DDFile', renewal: 'Продление сессии', reply: 'Сервис ответов',
  addressReady: 'Формат адреса корректен', invalidAddress: 'Введи корректный адрес сервера',
  logReady: 'Журнал DDNet доступен для чтения', missingLog: 'Выбери доступный журнал DDNet', missingNickname: 'Введи свой игровой ник',
  connected: 'AI Tee подключён', connecting: 'Подключаемся', waitingForGame: 'Ждём адрес сервера в журнале', disconnected: 'AI Tee отключён',
  noCode: 'Введи код доступа для проверки', malformedCode: 'Вставь только код доступа', accessPending: 'Проверяем доступ к сессии',
  accessValid: 'Подтверждён', accessDenied: 'Код недействителен или доступ закрыт', sessionExpired: 'Сессия истекла или завершилась', accessUnknown: 'Не удалось проверить доступ',
  renewalNotRun: 'Нет активной сессии', renewalPending: 'Первого продления ещё не было', renewalDelayed: 'Последнее продление не удалось', renewalSucceeded: 'Последнее продление прошло успешно',
  replyReady: 'Предварительная проверка пройдена', replyUnavailable: 'Сервис DDFile недоступен', replyNotChecked: 'Не проверялся',
 },
 zh: {
  check: '检查连接', close: '关闭', pending: '正在检查 DDNet 和 DDFile…', failed: '无法完成检查。',
  disclaimer: '检查 DDFile 时不会发送问题或运行 AI 模型。',
  target: '服务器设置', connection: 'DDNet', access: 'DDFile 访问权限', renewal: '会话续期', reply: '回复服务',
  addressReady: '服务器地址格式有效', invalidAddress: '请输入有效的服务器地址',
  logReady: 'DDNet 日志可以读取', missingLog: '请选择可读取的 DDNet 日志', missingNickname: '请输入游戏昵称',
  connected: 'AI Tee 已连接', connecting: '正在连接', waitingForGame: '正在等待日志中的服务器地址', disconnected: 'AI Tee 已断开',
  noCode: '请输入访问码进行验证', malformedCode: '请仅粘贴访问码', accessPending: '正在验证会话权限',
  accessValid: '已验证', accessDenied: '访问码无效或无权访问', sessionExpired: '会话已过期或结束', accessUnknown: '无法验证访问权限',
  renewalNotRun: '没有有效会话', renewalPending: '等待首次续期', renewalDelayed: '上次续期失败', renewalSucceeded: '上次续期成功',
  replyReady: '预检已通过', replyUnavailable: 'DDFile 服务不可用', replyNotChecked: '未检查',
 },
};

const statuses = {
 'Waiting for KoG login…': ['KoG-Anmeldung läuft…','Ожидаем входа в KoG…','正在等待 KoG 登录…'],
 'KoG is processing the login…': ['KoG verarbeitet die Anmeldung…','KoG обрабатывает запрос на вход…','KoG 正在处理登录…'],
 'KoG login confirmed · joining spectators…': ['KoG-Anmeldung bestätigt · Zuschauermodus…','Вход в KoG подтверждён · переходим в наблюдатели…','KoG 登录已确认 · 正在进入旁观模式…'],
 'KoG login confirmed · spectating': ['KoG-Anmeldung bestätigt · Zuschauermodus','Вход в KoG подтверждён · в наблюдателях','KoG 登录已确认 · 旁观中'],
 'KoG rejected the login code.': ['KoG hat den Anmeldecode abgelehnt.','KoG отклонил код входа.','KoG 拒绝了登录码。'],
 'KoG login was not confirmed.': ['KoG-Anmeldung wurde nicht bestätigt.','KoG не подтвердил вход.','KoG 登录未获确认。'],
 'KoG spectator mode was not confirmed.': ['KoG-Zuschauermodus wurde nicht bestätigt.','KoG не подтвердил переход в наблюдатели.','KoG 旁观模式未获确认。'],
 'KoG spectator mode ended.': ['KoG-Zuschauermodus beendet.','Режим наблюдателя KoG завершён.','KoG 旁观模式已结束。'],
 'Could not complete KoG login.': ['KoG-Anmeldung fehlgeschlagen.','Не удалось завершить вход в KoG.','无法完成 KoG 登录。'],
 'Could not verify the KoG server list.': ['Die KoG-Serverliste konnte nicht geprüft werden.','Не удалось проверить список серверов KoG.','无法验证 KoG 服务器列表。'],
 'The address is not in the official KoG server list.': ['Die Adresse steht nicht auf der offiziellen KoG-Serverliste.','Адреса нет в официальном списке серверов KoG.','该地址不在 KoG 官方服务器列表中。'],
 'Enter only the KoG in-game login code.': ['Gib nur den KoG-Anmeldecode ein.','Введи только игровой код входа KoG.','请仅输入 KoG 游戏内登录码。'],
 'Disconnected': ['Getrennt','Отключено','已断开'],
 'Waiting for your next DDNet connection…': ['Warte auf deine nächste DDNet-Verbindung…','Жду подключения DDNet…','等待 DDNet 连接…'],
 'Could not read the DDNet log.': ['DDNet-Log konnte nicht gelesen werden.','Не удалось прочитать журнал DDNet.','无法读取 DDNet 日志。'],
 'Select the DDNet log and enter your in-game name.': ['Wähle das DDNet-Log und gib deinen Spielnamen ein.','Выбери журнал DDNet и введи игровой ник.','请选择 DDNet 日志并输入游戏昵称。'],
 'Access code expired. Get a new code to follow.': ['Zugangscode abgelaufen. Erstelle einen neuen.','Код истёк. Получи новый код для автоследования.','访问码已过期，请生成新的访问码。'],
 'Disconnecting…': ['Verbindung wird getrennt…','Отключаемся…','正在断开…'],
 'Connecting…': ['Verbindung wird hergestellt…','Подключаемся…','正在连接…'],
 'Connection timed out': ['Verbindungszeit abgelaufen','Истекло время подключения','连接超时'],
 'Enter a hostname or IPv4 address with a valid port.': ['Gib einen Hostnamen oder eine IPv4-Adresse mit gültigem Port ein.','Введи имя хоста или IPv4 с действительным портом.','请输入主机名或 IPv4 地址及有效端口。'],
 'AI Tee could not renew this server session': ['AI Tee konnte die Sitzung nicht verlängern','Не удалось продлить игровую сессию','AI Tee 无法续期服务器会话'],
 'DDFile access expired or server session ended': ['DDFile-Zugang abgelaufen oder Sitzung beendet','Доступ DDFile истёк или сессия завершилась','DDFile 访问已过期或会话已结束'],
 'Connected · requesting spectator mode': ['Verbunden · Zuschauermodus wird angefragt','Подключено · переход в наблюдатели','已连接 · 正在请求旁观模式'],
 'AI Tee disconnected · your player is no longer on this server': ['AI Tee getrennt · dein Spieler hat den Server verlassen','AI Tee отключился · ты вышел с сервера','AI Tee 已断开 · 你已离开服务器'],
 'Connected · following ': ['Verbunden · folgt ','Подключено · следит за игроком ','已连接 · 跟随 '],
 'Connected · waiting for ': ['Verbunden · wartet auf ','Подключено · ждёт игрока ','已连接 · 等待 '],
 'Connected · spectating': ['Verbunden · im Zuschauermodus','Подключено · в наблюдателях','已连接 · 旁观中'],
 'Connected · spectator mode unconfirmed': ['Verbunden · Zuschauermodus unbestätigt','Подключено · режим наблюдателя не подтверждён','已连接 · 旁观模式未确认'],
 'DDFile session expired. Reconnect with a new code.': ['DDFile-Sitzung abgelaufen. Verbinde dich mit einem neuen Code.','Сессия DDFile истекла. Подключись с новым кодом.','DDFile 会话已过期，请使用新访问码重新连接。'],
 'Connected · DDFile is temporarily unavailable': ['Verbunden · DDFile vorübergehend nicht verfügbar','Подключено · DDFile временно недоступен','已连接 · DDFile 暂时不可用'],
 'The server rejected the password': ['Der Server hat das Passwort abgelehnt','Сервер отклонил пароль','服务器拒绝了密码'],
 'The server disconnected AI Tee': ['Der Server hat AI Tee getrennt','Сервер отключил AI Tee','服务器断开了 AI Tee'],
 'Connection refused or timed out': ['Verbindung abgelehnt oder Zeit abgelaufen','Сервер отклонил подключение или истекло время ожидания','连接被拒绝或超时'],
 'Server hostname not found': ['Server-Hostname nicht gefunden','Имя сервера не найдено','找不到服务器主机名'],
 'AI Tee is already active on this server': ['AI Tee ist auf diesem Server bereits aktiv','AI Tee уже работает на этом сервере','AI Tee 已在此服务器运行'],
 'Valid DDFile Member access code required': ['Gültiger DDFile-Zugangscode für Member erforderlich','Нужен действующий код доступа DDFile для Member','需要有效的 DDFile Member 访问码'],
 'DDFile nickname list is temporarily unavailable': ['DDFile-Nicknamenliste vorübergehend nicht verfügbar','Список ников DDFile временно недоступен','DDFile 昵称列表暂时不可用'],
 'Could not connect': ['Verbindung fehlgeschlagen','Не удалось подключиться','无法连接'],
};
export function translateStatus(message, language) {
 const index = ['de','ru','zh'].indexOf(language);
 if(index < 0) return message;
 if(statuses[message]) return statuses[message][index];
 for(const key of ['Connected · following ','Connected · waiting for ']) {
  if(message.startsWith(key)) return statuses[key][index] + message.slice(key.length);
 }
 return message;
}
