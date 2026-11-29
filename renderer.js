import { labels, translateStatus } from './launcher-copy.js';

const address = document.querySelector('#address');
const password = document.querySelector('#password');
const connect = document.querySelector('#connect');
const disconnect = document.querySelector('#disconnect');
const guests = document.querySelector('#guests');
const nickname = document.querySelector('#nickname');
const code = document.querySelector('#code');
const status = document.querySelector('#status');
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
let locale = 'en';
try { locale = localStorage.getItem('ai-tee-language') || 'en'; } catch {}
if (!Object.hasOwn(labels,locale)) locale = 'en';
let message = { key: 'ready' };
let updateMessage = '';
let available = null;
let version = '';
const copy = key => labels[locale][key];

function renderText() {
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : locale;
  language.value = locale;
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = copy(node.dataset.copy);
  nickname.placeholder = copy('nicknameHint');
  guests.placeholder = copy('guestNames');
  status.textContent = message.key ? copy(message.key) : translateStatus(message.text, locale);
  diagnostic.textContent = diagnosticLabels[locale][diagnosticState];
  updates.textContent = available ? copy('download') + ' ' + available : copy('check');
  updateStatus.textContent = updateMessage ? copy(updateMessage) : version ? 'v' + version : '';
}
language.addEventListener('change', () => {
  locale = language.value;
  try { localStorage.setItem('ai-tee-language',locale); } catch {}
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
void window.tee.version().then(value => { version = value; renderText(); });
renderText();
function setStatus(next) { message = next; renderText(); }
diagnostic.addEventListener('click', async () => {
  diagnosticState = await window.tee.copyDiagnostic().catch(() => false) ? 1 : 2;
  renderText();
});
window.tee.onStatus(({state,message,diagnostic: available}) => {
  diagnostic.hidden = !available;
  diagnosticState = 0;
  const active = state === 'connecting' || state === 'online';
  setStatus({text:message});
  status.dataset.state = state;
  address.disabled = password.disabled = code.disabled = nickname.disabled = guests.disabled = connect.disabled = active || state === 'stopping';
  disconnect.disabled = !active;
});
document.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  const secret = password.value;
  password.value = '';
  const access = code.value.trim();
  if (!/^[\w.-]{1,700}$/.test(access)) { setStatus({key:'badCode'}); return; }
  const guestNames = [...new Set(guests.value.split(',').map(name => name.trim()).filter(Boolean))];
  if (guestNames.length > 8 || guestNames.some(name => name.length > 32)) {
    setStatus({key:'badGuests'});
    return;
  }
  code.value = '';
  void window.tee.connect(address.value,secret,access,nickname.value.trim(),guestNames);
});
disconnect.addEventListener('click', () => void window.tee.disconnect());

document.querySelector('#open-code').addEventListener('click', () => void window.tee.openCode());
