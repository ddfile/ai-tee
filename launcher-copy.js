const keys = ['server','password','optional','nickname','code','member','getCode','guests','guestHint','connect','disconnect','chat','nicknameHint','guestNames','badCode','badGuests','check','download','checking','latest','failed','ready','downloading'];
const strings = {
 en: ['DDNet server','Server password','optional','Your in-game name','DDFile access code','Member required','Get code','Guest nicknames','optional, comma-separated, up to 8','Connect','Disconnect','in public chat','For auto-disconnect','Exact in-game nicknames','Paste only the access code.','Enter up to 8 guest nicknames of at most 32 characters each.','Check for updates','Install update','Checking…','Up to date','Update check failed','Ready to connect','Downloading…'],
 de: ['DDNet-Server','Serverpasswort','optional','Dein Spielername','DDFile-Zugangscode','Member erforderlich','Code holen','Gast-Nicknamen','optional, bis zu 8, per Komma trennen','Verbinden','Trennen','im öffentlichen Chat','Für automatische Trennung','Exakte Spielernamen','Füge nur den Zugangscode ein.','Bis zu 8 Gastnamen mit je höchstens 32 Zeichen.','Nach Updates suchen','Update installieren','Suche läuft…','Auf dem neuesten Stand','Updateprüfung fehlgeschlagen','Bereit zum Verbinden','Download läuft…'],
 ru: ['Сервер DDNet','Пароль сервера','необязательно','Твой игровой ник','Код доступа DDFile','нужна роль Member','Получить код','Гостевые ники','до 8 через запятую','Подключить','Отключить','в общем чате','Для автоотключения','Точные игровые ники','Вставь только код доступа.','Введи до 8 гостевых ников, до 32 символов каждый.','Проверить обновления','Установить обновление','Проверяем…','Установлена последняя версия','Не удалось проверить обновления','Готов к подключению','Скачиваем…'],
 zh: ['DDNet 服务器','服务器密码','选填','你的游戏昵称','DDFile 访问码','需要 Member 角色','获取访问码','访客昵称','选填，最多 8 个，以逗号分隔','连接','断开','在公共聊天中','用于自动断开','准确的游戏昵称','请仅粘贴访问码。','最多输入 8 个访客昵称，每个最多 32 个字符。','检查更新','安装更新','正在检查…','已是最新版本','检查更新失败','可以连接','正在下载…'],
};
export const labels = Object.fromEntries(Object.entries(strings).map(([lang, values]) => [lang, Object.fromEntries(keys.map((key, index) => [key, values[index]]))]));

const statuses = {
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
