import { flowCopy } from './live-flow-copy.js';
import { liveCopy } from './launcher-copy.js';
import { accountCopy } from './ai-tee-account-copy.mjs';

export function mountLive({ language, account }) {
  const api = window.tee;
  const tab = document.querySelector('#tab-live');
  const elements = Object.fromEntries([
    'status','detail','command','file','form','title','title-label','player','player-label','player-field','test','test-label',
    'folder-label','path','open-folder','settings-label','choose-folder','choose-source','auto-source','source-path',
    'toggle','secondary','guide',
  ].map(name => [name, document.querySelector('#live-' + name)]));
  let mirror = { phase: 'idle', file: '', error: '', folder: '', source: '' };
  let broadcast = { phase: 'idle', error: '', players: [] };
  let action = false;
  let playersKey = '';

  function render() {
    const locale = language();
    const c = flowCopy[locale];
    const folders = liveCopy[locale];
    const login = account();
    const running = ['live', 'retry', 'starting'].includes(broadcast.phase);
    const prepared = broadcast.phase === 'prepared';
    const ready = prepared && mirror.phase === 'ready' && Boolean(mirror.file);
    const phase = prepared ? (mirror.phase === 'error' ? 'error' : ready ? 'ready' : 'waiting') :
      !running && ['idle','error','done','pending'].includes(broadcast.phase) && !login.account
        ? (login.state === 'pending' ? 'pendingLogin' : 'signin') : broadcast.phase;
    tab.dataset.running = String(running);

    const error = broadcast.error || mirror.error;
    const detail = ['error', 'ready'].includes(phase) && error ? c[error] || folders[error] || c.unavailable :
      phase === 'done' ? (broadcast.test ? c.tested : broadcast.parts ? c.published : c.short) :
      phase === 'pendingLogin' ? [accountCopy[locale].pending, login.challenge].filter(Boolean).join(' · ') :
      c[phase + 'Hint'] || '';
    elements.status.textContent = c[phase];
    elements.status.dataset.phase = phase;
    elements.detail.textContent = detail;
    elements.detail.hidden = !detail;
    elements.command.hidden = phase !== 'waiting' && error !== 'sourceMissing';
    const map = running ? broadcast.map : (ready ? mirror.file.replace(/_\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d.*\.demo$/iu, '') : '');
    elements.file.textContent = map || '';
    elements.file.hidden = !map;

    elements.form.hidden = !ready;
    elements['title-label'].textContent = c.title;
    elements.title.placeholder = c.placeholder;
    elements['test-label'].textContent = c.test;
    elements['player-label'].textContent = c.player;
    elements['player-field'].hidden = broadcast.players.length < 2;
    const key = JSON.stringify(broadcast.players);
    if (key !== playersKey) {
      playersKey = key;
      const selected = elements.player.value;
      elements.player.replaceChildren(...broadcast.players.map(id => new Option(id, id)));
      if (broadcast.players.includes(selected)) elements.player.value = selected;
    }

    elements.path.textContent = elements.path.title = mirror.folder;
    elements['folder-label'].textContent = c.folder;
    elements['open-folder'].textContent = folders.open;
    elements['settings-label'].textContent = c.settings;
    elements['choose-folder'].textContent = folders.chooseFolder;
    elements['choose-source'].textContent = folders.chooseSource;
    elements['auto-source'].textContent = folders.resetSource;
    elements['auto-source'].hidden = !mirror.source;
    elements['source-path'].textContent = mirror.source || folders.autoSource;
    for (const key of ['choose-folder', 'choose-source', 'auto-source']) {
      elements[key].disabled = action || !['idle','done','error'].includes(broadcast.phase);
    }
    elements.toggle.textContent = phase === 'signin' ? accountCopy[locale].login :
      phase === 'pendingLogin' ? c.pendingLogin : ready || phase === 'waiting' ? c.publish : running ? c.end :
      phase === 'pending' ? c.again : c.prepare;
    elements.toggle.disabled = action || ['checking','finishing','pendingLogin','starting','waiting'].includes(phase);
    elements.secondary.hidden = !(prepared || running && broadcast.map);
    elements.secondary.textContent = prepared ? c.cancel : c.watch;
    elements.secondary.disabled = action;
    elements.guide.textContent = folders.guide;
  }

  const setMirror = value => { if (value) { mirror = value; render(); } };
  const setBroadcast = value => { if (value) { broadcast = value; render(); } };
  async function perform(call, update = setBroadcast) {
    if (action) return;
    action = true;
    render();
    try { update(await call()); }
    catch { setBroadcast({ ...broadcast, phase:'error', error:'unavailable' }); }
    finally { action = false; render(); }
  }

  function primary() {
    if (elements.toggle.disabled) return;
    if (['live','retry'].includes(broadcast.phase)) return perform(api.endLive);
    if (!account().account) return perform(() => api.signIn(language()), () => {});
    if (broadcast.phase === 'pending') return perform(api.endLive);
    if (broadcast.phase !== 'prepared' || mirror.phase === 'error') return perform(api.prepareLive);
    if (elements.form.reportValidity()) {
      return perform(() => api.publishLive({ title:elements.title.value, playerId:elements.player.value, test:elements.test.checked }));
    }
  }
  elements.toggle.addEventListener('click', primary);
  elements.form.addEventListener('submit', event => { event.preventDefault(); primary(); });
  elements.secondary.addEventListener('click', () => {
    if (broadcast.phase === 'prepared') void perform(api.endLive);
    else void api.openLiveSite('watch');
  });
  elements['choose-folder'].addEventListener('click', () => void perform(() => api.pickLiveFolder('folder'), setMirror));
  elements['choose-source'].addEventListener('click', () => void perform(() => api.pickLiveFolder('source'), setMirror));
  elements['auto-source'].addEventListener('click', () => void perform(api.resetLiveSource, setMirror));
  elements['open-folder'].addEventListener('click', () => void api.openLiveFolder());
  elements.guide.addEventListener('click', () => void api.openLiveSite('guide'));
  api.onLive(setMirror);
  api.onBroadcast(setBroadcast);
  void api.liveState().then(setMirror);
  void api.broadcastState().then(setBroadcast);
  return render;
}

