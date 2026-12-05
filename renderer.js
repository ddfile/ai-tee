import { connectionCopy, connectionSummaryCopy, kogCopy, labels, liveCopy, translateStatus } from './launcher-copy.js';
import {accountCopy} from './ai-tee-account-copy.mjs';

const address = document.querySelector('#address');
const password = document.querySelector('#password');
const kogCode = document.querySelector('#kog-code');
const connect = document.querySelector('#connect');
const disconnect = document.querySelector('#disconnect');
const guests = document.querySelector('#guests');
const nickname = document.querySelector('#nickname');
const code = document.querySelector('#code');
const status = document.querySelector('#status');
const follow = document.querySelector('#follow');
const chooseLog = document.querySelector('#choose-log');
const followText = document.querySelector('#follow-text');
let logPath = '';
const followLabels = {
  en: ['Follow me', 'Browse…', 'Set up the game log'],
  ru: ['Следовать за мной', 'Обзор…', 'Настройка журнала игры'],
  de: ['Mir folgen', 'Durchsuchen…', 'Spielprotokoll einrichten'],
  zh: ['跟随我', '浏览…', '设置游戏日志'],
};
const followGuide = {
  en: ['To create the log, enter this in DDNet’s F1 console.', 'Restart DDNet. For a different log folder, use Browse.'],
  ru: ['Чтобы создать журнал, введи команду в консоли F1 в DDNet.', 'Перезапусти DDNet. Если журнал в другой папке, нажми «Обзор».'],
  de: ['Gib diesen Befehl in der F1-Konsole von DDNet ein.', 'Starte DDNet neu. Für einen anderen Ordner nutze „Durchsuchen“.'],
  zh: ['在 DDNet 中按 F1，输入以下命令。', '重启 DDNet。日志在其他目录时，点“浏览”。'],
};
const followSettings = document.querySelector('#follow-settings');
const optionalAddress = document.querySelector('#address-optional');
function renderFollowMode() {
  followSettings.hidden = !follow.checked;
  optionalAddress.hidden = !follow.checked;
  address.required = !follow.checked;
  nickname.required = follow.checked;
  address.placeholder = follow.checked ? {
    en: 'From the DDNet log', ru: 'Из журнала DDNet',
    de: 'Aus dem DDNet-Log', zh: '从 DDNet 日志自动读取',
  }[locale] : 'hostname:8303';
}
follow.addEventListener('change', () => {
  renderFollowMode();
});
chooseLog.addEventListener('click', async () => {
  const path = await window.tee.chooseDdnetLog();
  if (path) { logPath = path; follow.checked = true; renderText(); }
});
const diagnostic = document.querySelector('#copy-diagnostic');
let diagnosticState = 0;
const diagnosticLabels = {
  en: ['Copy diagnostics', 'Diagnostics copied', 'Could not copy diagnostics'],
  ru: ['Скопировать диагностику', 'Диагностика скопирована', 'Не удалось скопировать диагностику'],
  de: ['Diagnose kopieren', 'Diagnose kopiert', 'Diagnose konnte nicht kopiert werden'],
  zh: ['复制诊断信息', '诊断信息已复制', '无法复制诊断信息'],
};
const language = document.querySelector('#language');
const updates = document.querySelector('#updates');
const updateStatus = document.querySelector('#update-status');
const checkConnection = document.querySelector('#check-connection');
const connectionDialog = document.querySelector('#connection-check');
const connectionMessage = document.querySelector('#connection-message');
const connectionResults = document.querySelector('#connection-results');
const connectionFields = [...document.querySelectorAll('[data-health-field]')];
const passed = new Set(['addressReady', 'logReady', 'connected', 'accessValid', 'renewalSucceeded', 'replyReady']);
const failed = new Set(['invalidAddress', 'missingLog', 'missingNickname', 'malformedCode', 'accessDenied', 'sessionExpired', 'renewalDelayed', 'replyUnavailable']);
let locale = 'en';
try { locale = localStorage.getItem('ai-tee-language') || 'en'; } catch {}
if (!Object.hasOwn(labels,locale)) locale = 'en';
const tabAi = document.querySelector('#tab-ai');
const tabLive = document.querySelector('#tab-live');
const liveElements = Object.fromEntries(['status','detail','file','folder-label','path','open-folder','settings-label',
  'choose-folder','choose-source','auto-source','source-path','toggle','account','browser-note','guide']
  .map(name => [name, document.querySelector('#live-' + name)]));
let liveState = { phase: 'idle', folder: '', source: '', file: '', bytes: 0, error: '' };
let liveAction = false;
let activeWorkspace = 'ai';
function selectWorkspace(next, focus = false) {
  activeWorkspace = next;
  for (const [name, tab] of [['ai', tabAi], ['live', tabLive]]) {
    const visible = name === next;
    tab.setAttribute('aria-selected', String(visible));
    tab.tabIndex = visible ? 0 : -1;
    document.querySelector('#workspace-' + name).hidden = !visible;
    if (visible && focus) tab.focus();
  }
}
for (const [name, tab] of [['ai', tabAi], ['live', tabLive]]) {
  tab.addEventListener('click', () => selectWorkspace(name));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    selectWorkspace(event.key === 'Home' ? 'ai' : event.key === 'End' ? 'live' : activeWorkspace === 'ai' ? 'live' : 'ai', true);
  });
}
function renderLive() {
  const c = liveCopy[locale];
  const { phase, folder, source, file, bytes, error } = liveState;
  const running = ['starting','waiting','ready','stopping'].includes(phase);
  tabLive.dataset.running = String(running);
  liveElements.status.textContent = c[phase];
  liveElements.status.dataset.phase = phase;
  liveElements.detail.textContent = error ? c[error] || c.helperFailed :
    { idle:c.idleHint, waiting:c.waitingHint, ready:c.readyHint }[phase] || '';
  liveElements.detail.hidden = !liveElements.detail.textContent;
  liveElements.file.hidden = !file || phase !== 'ready';
  liveElements.file.textContent = file ? file + ' · ' + new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / 1048576) + ' MB' : '';
  liveElements.path.textContent = folder;
  liveElements.path.title = folder;
  liveElements['folder-label'].textContent = c.folder;
  liveElements['open-folder'].textContent = c.open;
  liveElements['settings-label'].textContent = c.settings;
  liveElements['choose-folder'].textContent = c.chooseFolder;
  liveElements['choose-source'].textContent = c.chooseSource;
  liveElements['auto-source'].textContent = c.resetSource;
  liveElements['auto-source'].hidden = !source;
  liveElements['source-path'].textContent = source || c.autoSource;
  for (const button of ['choose-folder','choose-source','auto-source']) liveElements[button].disabled = running || liveAction;
  liveElements.toggle.textContent = running ? c.stop : c.start;
  liveElements.toggle.disabled = liveAction || phase === 'starting' || phase === 'stopping';
  liveElements.account.textContent = c.account;
  liveElements['browser-note'].textContent = c.browser;
  liveElements.guide.textContent = c.guide;
}
function setLive(value) {
  if (value) { liveState = value; renderLive(); }
}
async function performLive(action) {
  if (liveAction) return;
  liveAction = true;
  renderLive();
  try { setLive(await action()); }
  catch { setLive({ ...liveState, phase: 'error', error: 'helperFailed' }); }
  finally { liveAction = false; renderLive(); }
}
liveElements.toggle.addEventListener('click', () => void performLive(() =>
  ['waiting','ready'].includes(liveState.phase) ? window.tee.stopMirror() : window.tee.startMirror()));
liveElements['choose-folder'].addEventListener('click', () => void performLive(() => window.tee.pickLiveFolder('folder')));
liveElements['choose-source'].addEventListener('click', () => void performLive(() => window.tee.pickLiveFolder('source')));
liveElements['auto-source'].addEventListener('click', () => void performLive(() => window.tee.resetLiveSource()));
liveElements['open-folder'].addEventListener('click', () => void window.tee.openLiveFolder());
liveElements.account.addEventListener('click', () => void window.tee.openLiveSite('account'));
liveElements.guide.addEventListener('click', () => void window.tee.openLiveSite('guide'));
window.tee.onLive(setLive);
void window.tee.liveState().then(setLive);
let message = { key: 'ready' };
let updateMessage = '';
let available = null;
let version = '';
let accountState={state:'signed_out',account:null},activeConnection=false,activeAiChat;
const login=document.querySelector('#account-login'),logout=document.querySelector('#account-logout'),refreshAccount=document.querySelector('#account-refresh'),aiChat=document.querySelector('#ai-chat');
const manualAccess = document.querySelector('#manual-access');
const accountStatus = document.querySelector('#account-status');
const aiMode = document.querySelector('.ai-mode');
const aiHint = document.querySelector('#ai-mode-hint');
const accountLabels = {
  en: { cancel:'Cancel sign-in', options:'Connection settings', kog:'KoG login code', kogPlaceholder:'Code or /login …', kogHint:'Paste the code from kog.tw, including /login if copied.' },
  ru: { cancel:'Отменить вход', options:'Настройки подключения', kog:'Код входа KoG', kogPlaceholder:'Код или /login …', kogHint:'Вставь код с kog.tw. Можно вместе с /login.' },
  de: { cancel:'Anmeldung abbrechen', options:'Verbindungseinstellungen', kog:'KoG-Anmeldecode', kogPlaceholder:'Code oder /login …', kogHint:'Füge den Code von kog.tw ein, auch mit /login.' },
  zh: { cancel:'取消登录', options:'连接设置', kog:'KoG 登录码', kogPlaceholder:'登录码或 /login …', kogHint:'粘贴 kog.tw 的登录码，可以包含 /login。' },
};
function renderAccount(){
  const c=accountCopy[locale],a=accountState.account,pending=accountState.state==='pending';
  login.textContent=c.login;logout.textContent=pending?accountLabels[locale].cancel:c.logout;refreshAccount.textContent=c.refresh;
  login.hidden=Boolean(a)||pending;login.disabled=activeConnection;logout.hidden=!a&&!pending;refreshAccount.hidden=!a;refreshAccount.disabled=activeConnection;
  const error=accountState.error;
  const mode=activeConnection&&typeof activeAiChat==='boolean'?activeAiChat:a?.aiChat;
  accountStatus.hidden=!pending&&!error&&!a;
  accountStatus.textContent=pending?c.pending+' · '+accountState.challenge:error?(error==='secure_storage_unavailable'?c.storage:error==='login_timeout'?c.timeout:c.unavailable):a?a.name+' · '+(!a.verified?c.verification:mode?c.chat+' · '+a.dailyLimit+' '+c.unit:c.commands):'';
  aiMode.hidden=!a?.verified;
  aiHint.hidden=!a?.verified||Boolean(a.aiChat);
  aiMode.title=c.hint;
  aiChat.disabled=activeConnection||!a?.verified;document.querySelector('#ai-mode-label').textContent=c.mode;aiHint.textContent=c.waitingGrant;
  manualAccess.hidden=Boolean(a)||pending;
  if(manualAccess.hidden){manualAccess.open=false;code.value='';}
  connect.disabled=activeConnection||pending;
  document.querySelector('#manual-access-label').textContent=c.manual;
  code.required=false;nickname.required=Boolean(a)||follow.checked;
}
let checkState = '';
let connectionHealth;
const copy = key => labels[locale][key];

function renderConnection() {
  const text = connectionCopy[locale];
  checkConnection.textContent = document.querySelector('#connection-title').textContent = text.check;
  document.querySelector('#close-connection').textContent = text.close;
  document.querySelector('#connection-note').textContent = text.disclaimer;
  connectionMessage.textContent = text[checkState] || '';
  connectionMessage.hidden = !checkState;
  connectionResults.hidden = !connectionHealth;
  for (const el of document.querySelectorAll('[data-health-copy]')) el.textContent = text[el.dataset.healthCopy];
  for (const el of connectionFields) {
    const status = connectionHealth?.[el.dataset.healthField];
    el.textContent = text[status] || '';
    el.dataset.tone = passed.has(status) ? 'pass' : failed.has(status) ? 'fail' : 'neutral';
  }
}

function renderText() {
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : locale;
  language.value = locale;
  renderFollowMode();
  followText.textContent = followLabels[locale][0];
  chooseLog.textContent = followLabels[locale][1];
  document.querySelector('#follow-guide-label').textContent = followLabels[locale][2];
  const file = document.querySelector('#log-file');
  file.textContent = logPath || '%APPDATA%\\DDNet\\ai-tee-ddnet.log';
  file.title = file.textContent;
  document.querySelector('#follow-help').textContent = followGuide[locale][0];
  document.querySelector('#follow-restart').textContent = followGuide[locale][1];
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = copy(node.dataset.copy);
  nickname.placeholder = copy('nicknameHint');
  guests.placeholder = copy('guestNames');
  const kog = kogCopy[locale];
  document.querySelector('#connection-options-label').textContent = accountLabels[locale].options;
  document.querySelector('#kog-code-label').textContent = accountLabels[locale].kog;
  kogCode.placeholder = accountLabels[locale].kogPlaceholder;
  kogCode.title = accountLabels[locale].kogHint;
  document.querySelector('#guest-limit').textContent = { en:'up to 8', ru:'до 8', de:'bis zu 8', zh:'最多 8 个' }[locale];
  const detail = message.key ? copy(message.key) : translateStatus(message.text, locale);
  const summary = connectionSummaryCopy[locale];
  if (message.summary && Object.hasOwn(summary, message.summary)) {
    const service = document.createElement('span');
    service.dataset.service = message.summary;
    service.textContent = summary[message.summary];
    status.replaceChildren((message.kog ? kog.ready : summary.game) + ' · ', service);
    status.title = detail;
  } else {
    status.textContent = detail;
    status.removeAttribute('title');
  }
  diagnostic.textContent = diagnosticLabels[locale][diagnosticState];
  updates.textContent = available ? copy('download') + ' ' + available : copy('check');
  updateStatus.textContent = updateMessage ? copy(updateMessage) : version ? 'v' + version : '';
  renderConnection();
  renderAccount();
  renderLive();
}
language.addEventListener('change', () => {
  locale = language.value;
  try { localStorage.setItem('ai-tee-language',locale); } catch {}
  void window.tee.setLanguage(locale);
  renderText();
});
updates.addEventListener('click', async () => {
  updates.disabled = true;
  try {
    if (available) {
      updateMessage = 'downloading';
      renderText();
      await window.tee.downloadUpdate();
    } else {
      updateMessage = 'checking';
      renderText();
      available = await window.tee.checkUpdate();
      updateMessage = available ? '' : 'latest';
    }
  } catch {
    updateMessage = 'failed';
  } finally {
    updates.disabled = false;
    renderText();
  }
});
checkConnection.addEventListener('click', async () => {
  checkConnection.disabled = true;
  connectionHealth = null;
  checkState = 'pending';
  renderConnection();
  connectionDialog.showModal();
  try {
    connectionHealth = await window.tee.checkConnection(address.value, code.value, nickname.value, follow.checked);
    checkState = connectionHealth ? '' : 'failed';
  } catch {
    checkState = 'failed';
  } finally {
    checkConnection.disabled = false;
    renderConnection();
  }
});
void window.tee.version().then(value => { version = value; renderText(); });
window.tee.onAccount(value=>{const changed=value.account?.id!==accountState.account?.id;accountState=value;if(changed)aiChat.checked=Boolean(value.account?.verified);renderAccount();});
void window.tee.account().then(value=>{accountState=value;aiChat.checked=Boolean(value.account?.verified);renderAccount();});
login.addEventListener('click',()=>void window.tee.signIn(locale).catch(()=>{}));
logout.addEventListener('click',()=>void window.tee.signOut().catch(()=>{}));
refreshAccount.addEventListener('click',()=>void window.tee.refreshAccount().catch(()=>{}));
renderText();
void window.tee.setLanguage(locale);
new ResizeObserver(([entry]) => {
  const height = Math.ceil(entry.borderBoxSize[0].blockSize);
  void window.tee.fitContent(height);
}).observe(document.querySelector('main'), { box: 'border-box' });
function setStatus(next) { message = next; renderText(); }
diagnostic.addEventListener('click', async () => {
  diagnosticState = await window.tee.copyDiagnostic().catch(() => false) ? 1 : 2;
  renderText();
});
window.tee.onStatus(({state,message,summary,kog,diagnostic: available,following,aiChat:sessionAi}) => {
  diagnostic.hidden = !available;
  diagnosticState = 0;
  const active = state === 'connecting' || state === 'online' || state === 'waiting';
  tabAi.dataset.running = String(state === 'online' || state === 'waiting');
  activeConnection=active||state==='stopping';
  activeAiChat=sessionAi;
  setStatus({text:message,summary,kog});
  status.dataset.state = state;
  address.disabled = password.disabled = kogCode.disabled = code.disabled = nickname.disabled = guests.disabled = connect.disabled = active || state === 'stopping';
  follow.disabled = chooseLog.disabled = active || following || state === 'stopping';
  disconnect.disabled = !active && !following;
  disconnect.hidden = !activeConnection && !following;
  connect.hidden = !disconnect.hidden;
  renderAccount();
});
document.querySelector('#game-connection').addEventListener('submit', event => {
  event.preventDefault();
  if (activeConnection || accountState.state === 'pending') return;
  const secret = password.value;
  password.value = '';
  const access = code.value.trim();
  if (!accountState.account&&!/^[\w.-]{1,700}$/.test(access)) {
    if (manualAccess.open) { setStatus({key:'badCode'}); code.focus(); }
    else login.focus();
    return;
  }
  const guestNames = [...new Set(guests.value.split(',').map(name => name.trim()).filter(Boolean))];
  if (guestNames.length > 8 || guestNames.some(name => name.length > 32)) {
    setStatus({key:'badGuests'});
    return;
  }
  code.value = '';
  const kogLogin = kogCode.value.trim();
  kogCode.value = '';
  void window.tee.connect(address.value,secret,access,nickname.value.trim(),guestNames,follow.checked,locale,accountState.account?aiChat.checked:undefined,kogLogin);
});
disconnect.addEventListener('click', () => void window.tee.disconnect());

document.querySelector('#open-code').addEventListener('click', () => void window.tee.openCode());
