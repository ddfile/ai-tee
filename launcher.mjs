import {readGameCommand,commandHelp,commandDirectory,commandError,commandText,createCommandLanguages} from './game-commands.mjs';
import {safeSkinCommandLink} from './game-skin-command.mjs';
import {createLauncherAccount} from './launcher-account.mjs';
import {accountCopy} from './ai-tee-account-copy.mjs';
import { followGameLog } from './follow-game.mjs';
import { createKogDirectory, isLocalSpectator, normalizeKogCode, validKogCode, waitForKogSpectator } from './kog-login.mjs';
import { createLiveMirror } from './live-mirror.mjs';
import { createLivePublisher } from './live-publisher.mjs';
import { accessSync, constants, statSync, readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, clipboard, dialog, ipcMain, screen, shell, safeStorage } from 'electron';
import { randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { fileURLToPath } from 'node:url';
import tw from 'teeworlds';
import updater from 'electron-updater';
import { gameChatLines, gameServerAnswer, gameWhisperLine, readGameTimer, readGameTranslation, readTranslationReply,
  readTranslationPreference, readLastChatTranslation, recentTranslationText, pickGameMap, readStopwatch, createGameStopwatches,
  readGameReport,localSkinCommand,localClanCommand } from './game-chat.mjs';
import { createGameDnd, createGameGreetings, trackOwner, ownerLeftInChat, gameJoinName } from './owner-session.mjs';
import { checkDdfileConnection, connectionSnapshot, connectionSummary, parseGameAddress } from './connection-health.mjs';

let window, session, lastDiagnostic, following, selectedLog;
let closing = false;
let launcherLanguage = 'en';
let accountClient,requestedAiChat=true;
const here = name => fileURLToPath(new URL(name, import.meta.url));
const gameEndpoint = 'https://ddfile.tw/api/discord/ai-tee-game';
if (!app.commandLine.hasSwitch('user-data-dir')) {
  const profile = join(app.getPath('appData'), 'ddfile-ai-tee-game');
  mkdirSync(profile, { recursive: true });
  app.setPath('userData', profile);
}
const isKogServer = createKogDirectory();
const identity = {name:'AI Tee',clan:'ddfile.tw',skin:'file',country:-1,use_custom_color:0,color_body:0,color_feet:0};

function show(state, message) {
  if (state === 'online' && session) session.onlineMessage = message;
  if (!window.isDestroyed()) window.webContents.send('status', { state, message,
    summary: state === 'online' ? connectionSummary(session) : null, kog: Boolean(session?.kog),
    following: Boolean(following),aiChat:session?.aiChat, diagnostic: state !== 'stopping' && Boolean(lastDiagnostic) });
}

function recordAnswerFailure(active, started, phase, response, code) {
  lastDiagnostic = [
    'AI Tee ' + app.getVersion(),
    'UTC: ' + new Date().toISOString(),
    'Phase: ' + phase,
    'Reason: ' + code,
    'Elapsed ms: ' + Math.round(performance.now() - started),
    'HTTP: ' + (response?.status ?? 'none'),
    'Cloudflare Ray: ' + (response?.headers.get('cf-ray') || 'none'),
    'Last renewal result: ' + (active.renewalResult || 'none'),
  ].join('\n');
  active.ddfileUnavailable = true;
  show('online', active.onlineMessage || 'Connected');
}

function defaultDdnetLog() {
  return join(app.getPath('appData'), 'DDNet', 'ai-tee-ddnet.log');
}

function hasDdnetLog(path) {
  try { return statSync(path, { throwIfNoEntry: false })?.isFile() === true; }
  catch { return false; }
}

function canReadDdnetLog(path) {
  if (!hasDdnetLog(path)) return false;
  try { accessSync(path, constants.R_OK); return true; }
  catch { return false; }
}

function endFollowing() {
  following?.unwatch?.();
  if (following) following.kogCode = '';
  following = undefined;
}

async function enableFollowing(address, password, code, nickname, guests, kogCode) {
  const mode = { address: '', code, nickname, guests, kogCode, started: Date.now() };
  following = mode;
  try {
    mode.unwatch = await followGameLog(selectedLog, next => {
      if (closing || following !== mode || (session && mode.address === next)) return;
      mode.next = next;
      if (mode.switching) return;
      mode.switching = true;
      void (async () => {
        try {
          await stop();
          if (following !== mode || closing) return;
          if (!accountClient?.snapshot().account&&Date.now() - mode.started >= 3600000) {
            endFollowing();
            show('error', 'Access code expired. Get a new code to follow.');
            return;
          }
          mode.address = mode.next;
          if(accountClient?.snapshot().account)mode.code=await accountClient.credential();
          const secret = mode.address === address ? password : '';
          password = '';
          if (following === mode && !closing) {
            await connect(mode.address, secret, mode.code, mode.nickname, mode.guests, mode.kogCode, mode);
          }
        } catch {
          endFollowing();
          show('error', accountCopy[launcherLanguage].verification);
        } finally { mode.switching = false; }
      })();
    });
    if (following !== mode) mode.unwatch();
    return following === mode;
  } catch {
    endFollowing();
    show('error', 'Could not read the DDNet log.');
    return false;
  }
}

async function stop(message = 'Disconnected', state = 'idle', reason = 'connection_failed') {
  const active = session;
  if (!active || active.stopping) return active?.stopping;
  if (state === 'error') {
    lastDiagnostic = [
      'AI Tee ' + app.getVersion(),
      'UTC: ' + new Date().toISOString(),
      'Phase: ' + (active.online ? 'online' : active.claimed ? 'connecting_to_game' : 'claiming_session'),
      'Reason: ' + reason,
      'Last successful renewal: ' + (active.lastRenewal || 'none'),
      'Last renewal result: ' + (active.renewalResult || 'none'),
      'Consecutive failed renewals: ' + (active.renewalFailures || 0),
    ].join('\n');
  }
  active.abort.abort();
  clearTimeout(active.timeout);
  clearInterval(active.check);
  clearInterval(active.ownerCheck);
  clearInterval(active.rosterTimer);
  clearTimeout(active.leaseTimer);
  clearTimeout(active.replyTimer);
  clearTimeout(active.queuedChatTimer);
  clearTimeout(active.greetingTimer);
  for (const timer of active.playerTimers.values()) clearTimeout(timer.handle);
  show('stopping', 'Disconnecting…');
  active.stopping = (async () => {
    const client = active.client;
    if (client?.State === tw.Protocol.States.STATE_OFFLINE) {
      // The transport emits remote disconnect before it releases its UDP socket.
      client.clearAllIntervals();
      client.socket?.close();
    } else if (client) {
      await client.Disconnect().catch(() => {});
    }
    if (active.claimed) await active.leaseRequest({action:'release'}, AbortSignal.timeout(2500)).catch(() => {});
    session = undefined;
    if(!closing&&!following&&accountClient?.snapshot().account)void accountClient.refresh().catch(()=>{});
    if (following && !closing && state === 'idle') show('waiting', 'Waiting for your next DDNet connection…');
    else show(state, message);
  })();
  return active.stopping;
}

async function connect(address, password, code, ownerNickname, guests, kogCode = '', followMode) {
  if (session || closing) return;
  lastDiagnostic = undefined;
  const target = parseGameAddress(address);
  if (!target) return show('error', 'Enter a hostname or IPv4 address with a valid port.');
  const { host, port } = target;
  const active = { abort: new AbortController(), playerTimers: new Map(), conversations: new Map(), greetedRudra: false };
  const greetingFile = join(app.getPath('userData'), 'game-greetings.json');
  const greeted = new Map();
  try {
    const entries = JSON.parse(readFileSync(greetingFile, 'utf8'));
    for (const [name, at] of entries) {
      if (typeof name === 'string' && Number.isFinite(at) && at <= Date.now()) greeted.set(name, at);
    }
  } catch {}
  const greetings = createGameGreetings(Date.now, greeted, entries => {
    try {
      writeFileSync(greetingFile + '.tmp', JSON.stringify([...entries]));
      renameSync(greetingFile + '.tmp', greetingFile);
    } catch {}
  });
  const stopwatch = createGameStopwatches();
  const commandLanguages = createCommandLanguages();
  const translationDrafts = new Map();
  const translationPreferences = new Map();
  const translationThreads = new Map();
  const rememberTranslation = (whisper, from, to, targetId, language, token) => {
    if (!token || !/^(?:ru|en|de|zh)$/u.test(language)) return;
    const now = Date.now();
    for (const [key, item] of translationThreads) if (item.until <= now) translationThreads.delete(key);
    if (translationThreads.size >= 128) translationThreads.delete(translationThreads.keys().next().value);
    translationThreads.set(JSON.stringify([whisper, to, from]), { whisper, from, to, targetId, language, token, until: now + 120000 });
  };
  session = active;
  show('connecting', 'Connecting…');
  active.timeout = setTimeout(() => void stop('Connection timed out', 'error', 'connect_timeout'), 20000);
  try {
    const {address: ip} = await lookup(host, {family:4});
    if (session !== active || active.stopping) return;
    if (kogCode) {
      try { active.kog = await isKogServer(ip, port, active.abort.signal); }
      catch {
        if (session === active && !active.stopping) {
          await stop('Could not verify the KoG server list.', 'error', 'kog_directory_unavailable');
        }
        return;
      }
      if (session !== active || active.stopping) return;
      if (!active.kog) {
        kogCode = '';
        if (!followMode) {
          await stop('The address is not in the official KoG server list.', 'error', 'kog_unknown_server');
          return;
        }
      }
    }
    const server = ip + ':' + port;
    const instance = randomUUID();
    let credential = code;
    active.leaseRequest = (payload, signal) => fetch(gameEndpoint, {
      method: 'POST', redirect: 'error',
      headers: { authorization: 'Bearer ' + credential, 'content-type': 'application/json' },
      body: JSON.stringify({ ...payload, server, instance, sessionVersion: 1 }),
      signal,
    });
    const request = payload => active.leaseRequest(payload, AbortSignal.any([active.abort.signal, AbortSignal.timeout(12000)]));
    const refreshRoster = async action => {
      const response = await request(action === 'claim' ? { action, guests, ownerNickname,aiChat:requestedAiChat } : { action });
      if (response.status === 401 || response.status === 403) throw new Error('access_denied');
      if (response.status === 409) throw new Error(action === 'claim' ? 'server_occupied' : 'lease_lost');
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.nicks) || typeof data.session !== 'string') throw new Error('roster_unavailable');
      active.memberNicks = new Set(Array.isArray(data.memberNicks) ? data.memberNicks : []);
      active.aiChat=typeof data.aiChat==='boolean'?data.aiChat:true;
      active.renewAfter=Number.isInteger(data.renewAfter)&&data.renewAfter>=60&&data.renewAfter<=180?data.renewAfter*1000:120000;
      credential = data.session;
      return new Set(data.nicks);
    };
    active.nicks = await refreshRoster('claim');
    if (session !== active || active.stopping) {
      await active.leaseRequest({action:'release'}, AbortSignal.timeout(2500)).catch(() => {});
      return;
    }
    active.claimed = true;
    let lastRenewed = performance.now();
    const renewLease = async () => {
      if (session !== active || active.stopping || active.abort.signal.aborted) return;
      const before = connectionSummary(active);
      let delay = active.renewAfter;
      try {
        const response = await request({ action: 'renew' });
        if (session !== active || active.stopping || active.abort.signal.aborted) return;
        active.renewalResult = 'HTTP ' + response.status;
        if (response.status === 409) {
          void stop('AI Tee server session ended. Reconnect to continue.', 'error', 'lease_lost');
          return;
        }
        if (response.status === 401 || response.status === 403) {
          void stop('DDFile access expired. Reconnect with a new code.', 'error', 'renewal_access_denied');
          return;
        }
        if (!response.ok) throw Error('renew_unavailable');
        const renewal=await response.json();
        if(typeof renewal.aiChat==='boolean'&&renewal.aiChat!==active.aiChat){active.aiChat=renewal.aiChat;if(active.online)show('online',active.onlineMessage||'Connected');}
        active.lastRenewal = new Date().toISOString();
        active.renewalFailures = 0;
        lastRenewed = performance.now();
      } catch (error) {
        if (session !== active || active.stopping || active.abort.signal.aborted) return;
        if (error.message !== 'renew_unavailable') active.renewalResult = error.name === 'TimeoutError' ? 'timeout' : 'network_error';
        active.renewalFailures = (active.renewalFailures || 0) + 1;
        if (performance.now() - lastRenewed >= 300000) {
          void stop('AI Tee could not reach DDFile to renew the server session. Reconnect to continue.', 'error', 'renewal_unavailable');
          return;
        }
        delay = 5000;
      }
      if (before !== connectionSummary(active) && active.online) show('online', active.onlineMessage || 'Connected');
      active.leaseTimer = setTimeout(renewLease, delay);
    };
    active.leaseTimer = setTimeout(renewLease, active.renewAfter);
    active.rosterTimer = setInterval(async () => {
      try { active.nicks = await refreshRoster('roster'); }
      catch (error) {
        if (session === active && ['access_denied','lease_lost'].includes(error.message)) {
          void stop('DDFile access expired or server session ended', 'error', error.message === 'lease_lost' ? 'roster_lease_lost' : 'roster_access_denied');
        }
      }
    }, 300000);
    const client = active.client = new tw.Client(ip, port, identity.name, {
      identity, password, ddnet_version: { version: 19000, release_version: '19.0.0' },
    });
    const dnd = createGameDnd();
    const recentPublic = new Map();
    client.on('map_change', ({ map_name }) => { active.mapName = map_name; dnd.clear(); recentPublic.clear(); });
    client.on('snapshot', () => {
      const snapshot = client.SnapshotUnpacker;
      if (active.kog && active.online && !active.stopping &&
          snapshot.AllObjPlayerInfo.some(player => player.local && player.team !== -1)) {
        void stop('KoG spectator mode ended.', 'error', 'kog_spectator_ended');
        return;
      }
      const players = new Map(snapshot.AllObjClientInfo.map(player => [player.id, player.name]));
      commandLanguages.prune(players);
      dnd.prune(players, active.memberNicks);
      stopwatch.prune(players);
    });
    client.on('connected', async () => {
      if (session !== active || active.stopping || active.kogLoginStarted) return;
      clearTimeout(active.timeout);
      if (active.kog) {
        active.kogLoginStarted = true;
        const result = waitForKogSpectator(client, {
          code: kogCode,
          signal: active.abort.signal,
          onStatus: phase => show('connecting', {
            login: 'Waiting for KoG login…',
            processing: 'KoG is processing the login…',
            spectator: 'KoG login confirmed · joining spectators…',
          }[phase]),
        });
        kogCode = '';
        const outcome = await result;
        if (session !== active || active.stopping || outcome === 'cancelled') return;
        if (outcome !== 'spectating') {
          const message = {
            rejected: 'KoG rejected the login code.',
            loginTimeout: 'KoG login was not confirmed.',
            spectatorTimeout: 'KoG spectator mode was not confirmed.',
          }[outcome] || 'Could not complete KoG login.';
          void stop(message, 'error', 'kog_' + outcome);
          return;
        }
      }
      active.online = true;
      if (active.kog) show('online', 'KoG login confirmed · spectating');
      else {
        client.game.SetTeam(-1);
        show('online', 'Connected · requesting spectator mode');
      }
      if (ownerNickname && !active.ownerCheck) {
        const snapshot = client.SnapshotUnpacker;
        active.ownerState = trackOwner(ownerNickname, () =>
          snapshot.AllObjPlayerInfo.map(player => ({
            id: player.client_id, local: player.local,
            name: snapshot.getObjClientInfo(player.client_id)?.name,
          })));
        const checkOwner = () => {
          const state = active.ownerState();
          if (state === 'left') {
            void stop('AI Tee disconnected · your player is no longer on this server');
          } else if (state !== active.ownerStatus) {
            active.ownerStatus = state;
            const message = state === 'present' ? 'Connected · following ' + ownerNickname :
              'Connected · waiting for ' + ownerNickname;
            show('online', message);
          }
        };
        checkOwner();
        active.ownerCheck = setInterval(checkOwner, 500);
      }
      if (active.kog) return;
      const deadline = Date.now() + 4000;
      active.check = setInterval(() => {
        const spectator = isLocalSpectator(client);
        if (spectator || Date.now() >= deadline) {
          clearInterval(active.check);
          if (!active.ownerCheck) show('online', spectator ? 'Connected · spectating' : 'Connected · spectator mode unconfirmed');
        }
      }, 200);
    });
    const handleChat = async (event, queued = false) => {
      if (session === active && active.ownerStatus === 'present' && ownerLeftInChat(event, ownerNickname)) {
        void stop('AI Tee disconnected · your player is no longer on this server');
        return;
      }
      const {team,client_id,author} = event;
      const whisper = team === 3;
      if (session !== active || active.stopping || !active.online || (team !== 0 && !whisper) ||
          (active.ownerState && active.ownerState() !== 'present') ||
          author?.PlayerInfo?.local) return;
      if (client_id < 0) {
        if (active.kog) return;
        const joiningName = gameJoinName(event);
        const pendingName = active.greetingName;
        if (active.greetingTimer && (joiningName || (pendingName && ownerLeftInChat({
          ...event, message: event.message.replace(/^\*\*\* /u, ''),
        }, pendingName)))) {
          clearTimeout(active.greetingTimer);
          active.greetingTimer = undefined;
        }
        if (!joiningName || active.pending || Date.now() - (active.lastReply || 0) < 4500) return;
        const joining = greetings.join(event, active.memberNicks);
        if (!joining) return;
        active.greetingName = joining;
        active.greetingTimer = setTimeout(() => {
          active.greetingTimer = undefined;
          if (session !== active || active.stopping || !active.online || active.pending ||
            Date.now() - (active.lastReply || 0) < 4500 ||
            (active.ownerState && active.ownerState() !== 'present') || !active.memberNicks.has(joining)) return;
          const snapshot = client.SnapshotUnpacker;
          const matching = snapshot.AllObjPlayerInfo.filter(player => !player.local &&
            snapshot.getObjClientInfo(player.client_id)?.name === joining);
          if (matching.length !== 1) return;
          const greeting = greetings.greet(joining);
          if (greeting) client.game.Say(greeting);
        }, 1000);
        return;
      }
      const name = author?.ClientInfo?.name?.replace(/[\u0000-\u001f\u007f]/g,'').trim();
      if (!name) return;
      if (!queued && team === 0 && typeof event.message === 'string' && event.message.trim() && !/^AI Tee:\s*/iu.test(event.message) &&
          [...event.message].length <= 124 && !/[\p{Cc}\p{Cf}]/u.test(event.message)) {
        if (!recentPublic.has(client_id) && recentPublic.size >= 128) recentPublic.delete(recentPublic.keys().next().value);
        const previous = recentPublic.get(client_id);
        const messages = previous?.name === name ? previous.messages.slice(-4) : [];
        messages.push({ text: event.message.trim(), at: Date.now() });
        recentPublic.set(client_id, { name, messages });
      }
      const message = greetings.address(event.message, name);
      if (!message) return;
      const fullQuestion = message.replace(/^AI Tee:\s*/i, '').trim();
      const command = readGameCommand(fullQuestion);
      const isOwner = name === ownerNickname && active.ownerState?.isOwner(client_id);
      const conversationKey = whisper ? 'whisper:' + client_id : client_id;
      const saved = active.conversations.get(conversationKey);
      const watchChoice = saved?.name === name && ['game-watch','game-map-choice','game-command-watch','game-command-skin'].includes(saved.dialogue?.kind) &&
        Date.now() - saved.dialogue.at < (saved.dialogue.kind==='game-command-skin'?600000:120000) && /^(?:AI Tee:\s*)?[1-9][.!?]?$/iu.test(message.trim());
      const continuesReply = saved?.name === name && saved.remaining && Date.now() - saved.at < 600000 &&
        (command?.name==='more'&&!command.error&&!command.args || /^(?:AI Tee:\s*)?\/?(?:continue|go on|keep going|more|продолжай|продолжи|дальше|weiter|weiter bitte|继续|接着说)[.!?。！？]*$/iu.test(message.trim()));
      const confirmsTranslation = whisper && /^send[.!]?$/iu.test(message.trim());
      const toolContinuation=saved?.name===name&&saved.dialogue?.kind==='game-command-tool'&&Date.now()-saved.dialogue.at<600000&&/^(?:AI Tee:\s*)?(?:more|next|ещ[её]|дальше|mehr|weiter|更多|下一页)[.!?。！？ ]*$/iu.test(message.trim());
      const ready = Date.now() - (active.lastReply || 0) >= (watchChoice || confirmsTranslation || continuesReply ? 1000 : 4500) && !active.pending;
      if (!whisper && !watchChoice && !/^AI Tee:\s*\S/i.test(message)) {
        if (!dnd.size) return;
        const notice = dnd.mention(message, name, ready);
        if (!notice) return;
        active.lastReply = Date.now();
        client.game.Say(gameChatLines(name.replace(/^\/+/, '') || 'Player', notice)[0]);
        return;
      }
      if (active.greetingTimer) {
        clearTimeout(active.greetingTimer);
        active.greetingTimer = undefined;
      }
      let question = [...fullQuestion].slice(0, 240).join('');
      let commandLanguage = commandLanguages.get(client_id,name,launcherLanguage,command);
      if (!question) return;
      const stopwatchCommand = readStopwatch(command?.name==='stopwatch'?'/stopwatch '+command.args:question);
      const nickname = name.replace(/^\/+/, '') || 'Player';
      const replyBudget = whisper ? 124 - [...gameWhisperLine(name, 'x')].length + 1 : undefined;
      const formatReply = (text, page) => gameChatLines(nickname, text, replyBudget, page);
      const say = text => {
        if (!whisper) {
          client.game.Say(text);
          return;
        }
        const snapshot = client.SnapshotUnpacker;
        const matches = snapshot.AllObjPlayerInfo.filter(player =>
          snapshot.getObjClientInfo(player.client_id)?.name === name);
        if (matches.length !== 1 || matches[0].client_id !== client_id) return;
        const prefix = nickname + ': ';
        const line = gameWhisperLine(name, text.startsWith(prefix) ? text.slice(prefix.length) : text);
        if (line) client.game.Say(line);
      };
      const sendSecond = second => {
        if (second) {
          active.lastReply = Date.now() + 4500;
          active.replyTimer = setTimeout(() => {
            if (session === active && !active.stopping && (!active.ownerState || active.ownerState() === 'present')) {
              say(second);
            }
          }, 4500);
        }
      };
      if (command && (command.error || ['67','help','cmdlist','about','language','reset'].includes(command.name))) {
        const now = Date.now();
        if (now - (active.lastHelpReply ?? 0) < 4500) return;
        active.lastHelpReply = now;
        let reply;
        if (command.error) reply = commandError(command,commandLanguage);
        else if (command.name === 'language') {
          const language = command.args.toLowerCase();
          if (!['en','ru','de','zh','auto'].includes(language)) reply = commandHelp('language',commandLanguage);
          else {
            commandLanguages.set(client_id,name,language);
            commandLanguage = language === 'auto' ? command.language||'en' : language;
            reply = language==='auto'?commandText(commandLanguage,'Command language: AUTO (current command).','Язык команд: АВТО (по текущей команде).','Befehlssprache: AUTO (aktueller Befehl).','指令语言：自动（跟随当前指令）。'):
              commandText(commandLanguage,'Command language: ','Язык команд: ','Befehlssprache: ','指令语言：') + language.toUpperCase();
          }
        } else if (command.name === 'reset') {
          active.conversations.delete(conversationKey);
          reply = commandText(commandLanguage,'Conversation cleared.','Контекст диалога сброшен.','Gesprächskontext gelöscht.','对话上下文已清除。');
        } else if (command.name === '67') reply='67';
        else if (command.name === 'cmdlist') reply = commandDirectory(command.args.toLowerCase(),commandLanguage);
        else if (command.name === 'about') reply = 'AI Tee '+app.getVersion()+' · '+commandText(commandLanguage,
          'AI Tee by DDFile. DDNet, DDStats, DDRank, DDFile, Wiki and client releases. /cmdlist',
          'AI Tee от DDFile. DDNet, DDStats, DDRank, DDFile, Wiki и релизы клиентов. /cmdlist',
          'AI Tee von DDFile. DDNet, DDStats, DDRank, DDFile, Wiki und Client-Releases. /cmdlist',
          'AI Tee 由 DDFile 提供。数据：DDNet、DDStats、DDRank、DDFile、Wiki 和客户端版本。/cmdlist');
        else reply = commandHelp(command.args,commandLanguage);
        const page = {}, [first,second] = formatReply(reply,page);
        if (command.name !== 'reset') active.conversations.set(conversationKey,{name,history:[],dialogue:null,at:Date.now(),remaining:page.remaining});
        if (first) say(first);
        active.lastReply = Date.now();
        sendSecond(second);
        return;
      }
      if (command?.name === 'timer' && !readGameTimer(/^(?:cancel|stop)$/iu.test(command.args) ? 'cancel timer' : 'timer ' + command.args) ||
          command?.name === 'stopwatch' && !stopwatchCommand ||
          command?.name === 'dnd' && !/^(?:(?:on(?:\s+\d{1,3}m)?)|off|status|summary)?$/iu.test(command.args)) {
        say(formatReply(commandHelp(command.name,commandLanguage))[0]);
        active.lastReply = Date.now();
        return;
      }
      const listContinuation = saved?.name === name && ['game-command-list','game-command-skin','game-command-tool'].includes(saved.dialogue?.kind) &&
        Date.now() - saved.dialogue.at < 600000 && saved.dialogue.hasMore;
      if (command?.name === 'more' && !continuesReply && !listContinuation) {
        say(formatReply(commandText(commandLanguage,'No further reply.','Продолжения нет.','Keine weitere Antwort.','没有更多回复。'))[0]);
        active.lastReply = Date.now();
        return;
      }
      if (command && ['timer','dnd','report'].includes(command.name)) {
        question = command.name === 'timer' && /^(?:cancel|stop)$/iu.test(command.args) ? 'cancel timer'
          : command.name === 'report' ? 'report' + (command.args ? ' - ' + command.args.replace(/^[-–—]\s*/u,'') : '')
          : command.name + (command.args ? ' ' + command.args : '');
      }
      if (/^(?:help|помощь|команды)[.!?]*$/iu.test(question)) {
        const page = {}, [first,second] = formatReply(commandHelp('',commandLanguage),page);
        active.conversations.set(conversationKey,{name,history:[],dialogue:null,at:Date.now(),remaining:page.remaining});
        if (first) say(first);
        active.lastReply = Date.now();
        sendSecond(second);
        return;
      }
      if (stopwatchCommand && (active.nicks.has(name)||command?.name==='stopwatch')) {
        // Capture the time at the command, independently of AI reply cooldowns.
        if (!active.stopwatchCommands) active.stopwatchCommands = new Map();
        const now = performance.now();
        if (now - (active.stopwatchCommands.get(client_id) ?? -Infinity) < 300) return;
        active.stopwatchCommands.set(client_id, now);
        say(formatReply(stopwatch(client_id, name, {...stopwatchCommand,...(command?.name==='stopwatch'?{lang:commandLanguage}:{})}))[0]);
        return;
      }
      if (!ready) {
        if (!queued && !active.queuedChatTimer && active.nicks.has(name)) {
          const expires = Date.now() + 20000;
          const retry = () => {
            active.queuedChatTimer = undefined;
            if (session !== active || active.stopping || Date.now() >= expires) return;
            if (active.pending || Date.now() - (active.lastReply || 0) < 4500) {
              active.queuedChatTimer = setTimeout(retry, 300);
              return;
            }
            const snapshot = client.SnapshotUnpacker;
            if (!snapshot.AllObjPlayerInfo.some(player => player.client_id === client_id && !player.local) ||
                snapshot.getObjClientInfo(client_id)?.name !== name || !active.nicks.has(name)) return;
            void handleChat(event, true);
          };
          active.queuedChatTimer = setTimeout(retry, 300);
        }
        return;
      }

      const accessQuestion = /^(?:access|доступ|why.*(?:answer|respond|ignor)|почему.*(?:отвеч|игнор))/iu.test(question);
      if (accessQuestion) {
        active.lastReply = Date.now();
        say(nickname + (/\p{Script=Cyrillic}/u.test(question) ?
          ': Запросы тратят лимит. Вступи в Discord DDFile и укажи игровой ник: ddfile.tw' :
          ': Questions use quota. Join DDFile Discord and match your in-game nickname. See ddfile.tw.'));
        return;
      }
      const dndCommand = /^\/?dnd(?:\s+(on|off|status|summary))?(?:\s+(\d{1,3})m)?$/i.exec(question);
      if (dndCommand) {
        active.lastReply = Date.now();
        if (!isOwner && !active.memberNicks.has(name)) {
          say(formatReply(commandText(commandLanguage,'DND is available to DDFile participants and the session owner.','DND доступен участникам DDFile и владельцу сессии.','DND ist für DDFile-Mitglieder und den Sitzungsinhaber verfügbar.','DND 仅供 DDFile 成员和会话所有者使用。'))[0]);
          return;
        }
        const action = dndCommand[1]?.toLowerCase() || 'status';
        const minutes = Number(dndCommand[2]);
        const reply = action === 'summary' && !whisper ? commandText(commandLanguage,'Private summary: /w "AI Tee" /dnd summary','Личная сводка: /w "AI Tee" /dnd summary','Private Übersicht: /w "AI Tee" /dnd summary','私聊汇总：/w "AI Tee" /dnd summary')
          : dndCommand[2] && (action !== 'on' || minutes < 1 || minutes > 240) ? commandHelp('dnd',commandLanguage)
          : dnd.command(client_id, name, isOwner, action, minutes,command?.name==='dnd'?commandLanguage:'en');
        say(formatReply(reply)[0]);
        return;
      }
      const replyTranslation = readTranslationReply(question);
      const availableThreads = replyTranslation ? [...translationThreads.values()].filter(item =>
        item.whisper === whisper && item.to === name && item.targetId === client_id &&
        item.until > Date.now() && (!replyTranslation.recipient || replyTranslation.recipient === item.from)) : [];
      const authorized = active.nicks.has(name)||Boolean(command&&!command.error);
      if (!authorized && !availableThreads.length &&
        !(confirmsTranslation && translationDrafts.get(client_id)?.sender === name)) return;
      const reportCommand = authorized ? readGameReport(question) : null;
      if (reportCommand?.hint) {
        active.lastReply = Date.now();
        say(formatReply(reportCommand.hint)[0]);
        return;
      }
      const snapshot = client.SnapshotUnpacker;
      const findRecipient = target => {
        const matches = snapshot.AllObjPlayerInfo.filter(player => !player.local &&
          snapshot.getObjClientInfo(player.client_id)?.name === target);
        return matches.length === 1 ? matches[0].client_id : undefined;
      };
      const translationText = (en, ru) => /\p{Script=Cyrillic}/u.test(question) ? ru : en;
      const translationNotice = (en, ru) => {
        active.lastReply = Date.now();
        say(formatReply(translationText(en, ru))[0]);
      };
      if (/^(?:метка|bookmark|mark live)(?=$|[ .,!?—–:-])/iu.test(question) && !isOwner) {
        translationNotice('Only the session owner can add LIVE bookmarks.', 'Метки LIVE может добавить владелец сессии.');
        return;
      }
      const preference = authorized ? readTranslationPreference(question) : null;
      if (preference) {
        if (preference.language === undefined) {
          translationNotice('Use: translation language DE, EN, RU, CN or reset.', 'Пример: язык переводов DE, EN, RU, CN или сброс.');
        } else if (!preference.language) {
          translationPreferences.delete(name);
          translationNotice('Default translation language cleared.', 'Язык переводов сброшен.');
        } else {
          translationPreferences.set(name, preference.language);
          const label = preference.language === 'zh' ? 'CN' : preference.language.toUpperCase();
          translationNotice('Translation language: ' + label, 'Язык переводов: ' + label);
        }
        return;
      }
      const pickedMap = authorized ? pickGameMap(question) : null;
      if (pickedMap !== null) {
        if (pickedMap) translationNotice(pickedMap, pickedMap);
        else translationNotice('List 2–8 distinct maps, separated by commas.', 'Перечисли 2–8 разных карт через запятую.');
        return;
      }
      if (confirmsTranslation) {
        const draft = translationDrafts.get(client_id);
        if (draft?.sender !== name || draft.until <= Date.now()) {
          translationDrafts.delete(client_id);
          translationNotice('No active translation draft.', 'Нет активного черновика перевода.');
          return;
        }
        translationDrafts.delete(client_id);
        if (findRecipient(draft.recipient) !== draft.recipientId || draft.recipientId === undefined) {
          translationNotice('Recipient is no longer available.', 'Получатель больше не доступен.');
          return;
        }
        active.lastReply = Date.now();
        client.game.Say(draft.line);
        rememberTranslation(true, name, draft.recipient, draft.recipientId, draft.language, draft.relay);
        return;
      }
      if (replyTranslation && availableThreads.length !== 1) {
        if (availableThreads.length > 1) translationNotice('Use reply Nick: text to choose the recipient.', 'Уточни кому: ответь Nick: текст.');
        else translationNotice('No recent translation to reply to in this chat.', 'В этом чате нет недавнего перевода для ответа.');
        return;
      }
      const lastChat = authorized ? readLastChatTranslation(question) : null;
      let publicMessage;
      if (lastChat) {
        let nick = lastChat.name;
        for (;;) {
          const id = findRecipient(nick);
          if (id !== undefined) {
            publicMessage = recentPublic.get(id);
            break;
          }
          if (!/[?？。]$/u.test(nick)) break;
          nick = nick.slice(0, -1).trimEnd();
        }
        lastChat.name = nick;
      }
      const publicText = lastChat && publicMessage?.name === lastChat.name
        ? recentTranslationText(publicMessage.messages, lastChat.group) : '';
      if (lastChat && (!lastChat.language || !publicText)) {
        const hints = {
          en: ['I haven’t seen a recent public message from that nickname.', 'Choose EN, RU, DE or CN.'],
          ru: ['Не видел недавнего сообщения от этого ника в общем чате.', 'Выбери EN, RU, DE или CN.'],
          de: ['Keine aktuelle öffentliche Nachricht von diesem Namen gesehen.', 'Wähle EN, RU, DE oder CN.'],
          zh: ['没有看到该昵称最近的公开消息。', '请选择 EN、RU、DE 或 CN。'],
        };
        active.lastReply = Date.now();
        say(formatReply(hints[lastChat.locale][lastChat.language ? 0 : 1])[0]);
        return;
      }
      const thread = availableThreads[0];
      const translation = replyTranslation ? { ...replyTranslation, recipient: thread.from, language: thread.language }
        : lastChat ? { language: lastChat.language, text: publicText, recipient: '' }
          : readGameTranslation(question, translationPreferences.get(name) || '');
      const recipientId = translation?.recipient ? findRecipient(translation.recipient) : undefined;
      if (translation && (!translation.language || translation.recipient && (recipientId === undefined || recipientId === client_id ||
        translation.recipient.startsWith('/')))) {
        if (!translation.language) translationNotice('Use: translate for Nick to DE: text', 'Пример: переведи для Nick на DE: текст');
        else translationNotice('Give the exact nickname of another player on this server.', 'Укажи точный ник другого игрока на сервере.');
        return;
      }
      if (translation && whisper) translationDrafts.delete(client_id);
      const localId = snapshot.AllObjPlayerInfo.find(player => player.local)?.client_id;
      const visiblePlayers = snapshot.AllObjClientInfo.filter(player =>
        player.id !== localId && typeof player.name === 'string' && player.name.trim());
      const skinSelection = saved?.name===name&&saved.dialogue?.kind==='game-command-skin'&&Date.now()-saved.dialogue.at<600000&&command?.name==='skin'&&/^[1-4]$/u.test(command.args);
      const skinCommand = !translation&&!skinSelection?localSkinCommand(command,client_id,visiblePlayers,author.ClientInfo,commandLanguage):null;
      const clanCommand = !translation?localClanCommand(command,client_id,visiblePlayers,author.ClientInfo,commandLanguage):null;
      const shortcuts = {map:'current map',skin:'my skin',clan:'my clan'};
      const shortcut = question.toLowerCase();
      const serverAnswer = clanCommand?.reply || skinCommand?.reply || !translation && gameServerAnswer(Object.hasOwn(shortcuts, shortcut) ? shortcuts[shortcut] : question,
        client_id, visiblePlayers, active.mapName, author.ClientInfo);
      if (serverAnswer) {
        const previous = active.conversations.get(conversationKey);
        if (previous?.name === name) delete previous.feedbackReceipt;
        active.lastReply = Date.now();
        const page={},[first, second] = formatReply(serverAnswer,page);
        if(skinCommand||clanCommand)active.conversations.set(conversationKey,{name,history:[],dialogue:null,at:Date.now(),remaining:page.remaining});
        say(first);
        sendSecond(second);
        return;
      }
      if (/^(?:reset|new topic|новая тема|сбрось контекст)[.!?]*$/iu.test(question)) {
        active.conversations.delete(conversationKey);
        active.lastReply = Date.now();
        say(nickname + (/\p{Script=Cyrillic}/u.test(question)
          ? ': Начинаем новую тему.' : ': Ready for a new topic.'));
        return;
      }
      const timer = readGameTimer(question);
      if (timer) {
        active.lastReply = Date.now();
        const timerLanguage = command?.name==='timer'?commandLanguage:timer.language;
        const timerCopy=(en,ru,de,zh)=>commandText(timerLanguage,en,ru,de,zh);
        const key = conversationKey;
        let previous = active.playerTimers.get(key);
        if (previous && previous.name !== name) {
          clearTimeout(previous.handle);
          active.playerTimers.delete(key);
          previous = undefined;
        }
        if (timer.action) {
          const reply = (en,ru,de,zh) => say(formatReply(timerCopy(en,ru,de,zh))[0]);
          if (!previous) reply('No active timer.','Нет активного таймера.','Kein Timer läuft.','没有正在运行的计时器。');
          else if (timer.action === 'cancel') {
            clearTimeout(previous.handle);
            active.playerTimers.delete(key);
            reply('Timer canceled.','Таймер отменён.','Timer abgebrochen.','计时器已取消。');
          } else {
            const seconds = Math.max(0, Math.ceil((previous.endsAt - Date.now()) / 1000));
            const remaining = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
            reply(remaining+' left.','Осталось '+remaining+'.','Noch '+remaining+'.','剩余 '+remaining+'。');
          }
          return;
        }
        if (timer.seconds < 1 || timer.seconds > 3600 || (!previous && active.playerTimers.size >= 8)) {
          say(formatReply(timerCopy('Timers: 1 s–60 min; up to 8 active.','Таймер: 1 с–60 мин; до 8 активных.','Timer: 1 s–60 min; bis zu 8 aktiv.','计时器：1 秒至 60 分钟；最多同时 8 个。'))[0]);
          return;
        }
        clearTimeout(previous?.handle);
        const running = { name, endsAt: Date.now() + timer.seconds * 1000 };
        const notify = () => {
          const snapshot = client.SnapshotUnpacker;
          if (session !== active || active.stopping ||
              (active.ownerState && active.ownerState() !== 'present') ||
              !snapshot.getObjPlayerInfo(client_id) || snapshot.getObjClientInfo(client_id)?.name !== name) {
            active.playerTimers.delete(key);
            return;
          }
          const wait = Math.max(active.pending ? 500 : 0, 4500 + (active.lastReply || 0) - Date.now());
          if (wait) {
            running.handle = setTimeout(notify, wait);
            return;
          }
          active.playerTimers.delete(key);
          active.lastReply = Date.now();
          say(formatReply(timerCopy('Time is up!','Время вышло!','Zeit abgelaufen!','时间到！'))[0]);
        };
        running.handle = setTimeout(notify, timer.seconds * 1000);
        active.playerTimers.set(key, running);
        say(formatReply(timerCopy('Timer started.','Таймер запущен.','Timer gestartet.','计时器已启动。'))[0]);
        return;
      }
      const now = Date.now();
      if (authorized && continuesReply) {
        const [first, second] = formatReply(saved.remaining, saved);
        active.lastReply = now;
        say(first);
        sendSecond(second);
        return;
      }
      const context = saved?.name === name && now - saved.at < 600000 ? saved : { name, history: [], dialogue: null };
      const remember = (reply, dialogue = null) => {
        const history = [...context.history, {role:'user',content:question}, {role:'assistant',content:reply.slice(0,500)}].slice(-4);
        active.conversations.set(conversationKey, { name, history, dialogue, at: Date.now() });
      };
      if (!active.greetedRudra && name === 'Rudra' && guests.includes(name) && /^(?:привет|здравствуй|hi|hello|hey)[.!?]*$/iu.test(question)) {
        const reply = 'Привет! Можем поговорить о влиянии творчества Гейне на русскую поэзию?';
        active.greetedRudra = true;
        active.lastReply = now;
        remember(reply);
        say(formatReply(reply)[0]);
        return;
      }
      const report = reportCommand?.submit === true;
      if (!report && now < (active.answerRetryAt || 0)) return;
      const reportOutage = () => {
        const failedAt = Date.now();
        active.answerRetryAt = failedAt + 10000;
        if (failedAt - (active.lastOutageNotice || 0) < 60000) return;
        active.lastOutageNotice = failedAt;
        if (translation) translationNotice('Translation is temporarily unavailable.', 'Перевод временно недоступен.');
        else if(command)say(formatReply(commandText(commandLanguage,'DDFile is temporarily unavailable.','DDFile временно недоступен.','DDFile ist vorübergehend nicht verfügbar.','DDFile 暂时不可用。'))[0]);
        else say(formatReply(/\p{Script=Cyrillic}/u.test(question)
          ? 'DDFile временно недоступен.' : 'DDFile is temporarily unavailable.')[0]);
      };
      active.lastReply = now;
      const saveFailure = (phase, response, code) => {
        recordAnswerFailure(active, started, phase, response, code);
        if (report || translation) return;
        const previous = active.conversations.get(conversationKey);
        active.conversations.set(conversationKey, {
          ...(previous?.name === name ? previous : { history: [], dialogue: null }),
          name, at: Date.now(),
          answerFailure: { id: randomUUID(), at: Date.now(), code, ms: Math.round(performance.now() - started),
            http: response?.status, ray: response?.headers.get('cf-ray') },
        });
      };
      active.pending = true;
      const started = performance.now();
      let phase = 'request', response;
      try {
        response = await fetch(gameEndpoint, {
          method: 'POST',
          redirect: 'error',
          headers: { authorization: 'Bearer ' + credential, 'content-type': 'application/json' },
          body: JSON.stringify({ question: translation?.text || question, nickname: name, server, instance, sessionVersion: 1,
            ...(translation ? { action: 'translate', language: translation.language, recipient: translation.recipient, whisper, relay: thread?.token }
              : report ? { feedbackReceipt: context.feedbackReceipt, answerFailure: context.answerFailure,...(command?.name==='report'?{commandLanguage}:{}) } : { history: context.history, dialogue: context.dialogue, mapName: active.mapName, mapLinks: 1, ...(command||watchChoice||toolContinuation ? {commandLanguage} : {}),...(clanCommand?.tag?{commandClan:clanCommand.tag}:{}) }) }),
          signal: AbortSignal.any([active.abort.signal, AbortSignal.timeout(15000)]),
        });
        if (session !== active || active.stopping || (active.ownerState && active.ownerState() !== 'present')) return;
        if (response.status === 401) {
          void stop('DDFile session expired. Reconnect with a new code.', 'error');
          return;
        }
        if (response.status >= 500) {
          const type = response.headers.get('content-type') || '';
          let code = 'http_error';
          if (type.includes('application/json')) {
            const data = await response.json().catch(() => null);
            if (typeof data?.error === 'string' && /^[a-z0-9_]{1,64}$/.test(data.error)) code = data.error;
          } else if (response.status === 503 && type.includes('text/plain')) {
            const body = await response.text().catch(() => '');
            const match = /^error code: (\d{4})\s*$/i.exec(body);
            if (match) code = 'cloudflare_' + match[1];
          }
          saveFailure('http_response', response, code);
          reportOutage();
          return;
        }
        phase = 'response_json';
        const data = await response.json();
        phase = 'answer_delivery';
        if (response.status === 403 && data.error === 'ddfile_nickname_required') return;
        if (!response.ok) {
          if (response.status === 409) {
            const code = typeof data?.error === 'string' && /^[a-z0-9_]{1,64}$/.test(data.error) ? data.error : 'http_error';
            saveFailure('http_response', response, code);
          }
          if (typeof data.reply==='string' && ['game_ai_disabled','ask_game_owner_limit','ask_game_actor_limit'].includes(data.error)) {
            say(nickname+': '+data.reply);
            return;
          }
          if (translation) {
            if (response.status === 429) translationNotice('Translation limit reached.', 'Лимит переводов исчерпан.');
            else translationNotice('Translation is temporarily unavailable.', 'Перевод временно недоступен.');
            return;
          }
          say(nickname + (response.status === 429 ? ': AI Tee has reached a usage limit.' : ': AI Tee is temporarily unavailable.'));
          return;
        }
        if (!report && (translation ? typeof data.translation === 'string' && data.translation.trim()
          : typeof data.reply === 'string' && data.reply.trim() || typeof data.mapLink === 'string' && data.mapLink.trim()) &&
          (active.ddfileUnavailable || !active.lastAnswerSucceeded)) {
          active.ddfileUnavailable = false;
          active.answerRetryAt = 0;
          active.lastOutageNotice = 0;
          active.lastAnswerSucceeded = true;
          show('online', active.onlineMessage || 'Connected');
        }
        if (translation) {
          const { recipient, language } = translation;
          const translated = typeof data.translation === 'string' ? data.translation.trim() : '';
          if (!translated || /[\p{Cc}\p{Cf}]/u.test(translated)) {
            translationNotice('Translation is temporarily unavailable.', 'Перевод временно недоступен.');
            return;
          }
          if (recipient && findRecipient(recipient) !== recipientId) {
            translationNotice('Recipient is no longer available.', 'Получатель больше не доступен.');
            return;
          }
          const code = language === 'zh' ? 'CN' : language.toUpperCase();
          const preview = code + ' · ' + translated + (recipient ? ' · send' : '');
          const directed = translated + ` (${name} · ${code})`;
          const publicLine = recipient ? recipient + ': ' + directed : nickname + ': ' + preview;
          const privateLine = recipient ? gameWhisperLine(recipient, directed) : '';
          const previewLine = whisper ? gameWhisperLine(name, preview) : '';
          const fits = whisper ? previewLine.endsWith(' ' + preview) && (!recipient || privateLine.endsWith(' ' + directed))
            : [...publicLine].length <= 124;
          if (!fits) {
            translationNotice('Translation won’t fit. Shorten the original.', 'Перевод не помещается. Сократи исходный текст.');
            return;
          }
          if (whisper) {
            if (findRecipient(name) !== client_id) return;
            for (const [id, draft] of translationDrafts) {
              if (draft.until <= Date.now()) translationDrafts.delete(id);
            }
            if (recipient) translationDrafts.set(client_id, { sender: name, recipient, recipientId, line: privateLine,
              language: data.sourceLanguage, relay: data.relay, until: Date.now() + 120000 });
            client.game.Say(previewLine);
          } else {
            client.game.Say(publicLine);
            if (recipient) rememberTranslation(false, name, recipient, recipientId, data.sourceLanguage, data.relay);
          }
          active.lastReply = Date.now();
          return;
        }
        const gameLink = typeof data.mapLink==='string'&&/^(?:https:\/\/ddfile\.tw\/ddfile\/(?:ddnet|kog|ddrock|teehistorian)\/\S+|https:\/\/ddnet\.org\/watch\/\?uuid=[a-f0-9-]{36})$/iu.test(data.mapLink)?data.mapLink:safeSkinCommandLink(data.skinLink);
        if (gameLink) {
          const message = nickname + ': ' + gameLink;
          const fits = whisper ? gameWhisperLine(name, gameLink).endsWith(' ' + gameLink) : [...message].length <= 124;
          if (fits) {
            if (whisper || Date.now() - (active.lastPublicMapLink || 0) >= 30000) {
              if (!whisper) active.lastPublicMapLink = Date.now();
              active.lastReply = Date.now();
              remember(gameLink, data.dialogue);
              active.conversations.get(conversationKey).feedbackReceipt = data.feedbackReceipt;
              say(message);
            } else {
              const [notice] = formatReply(data.mapLinkRetry);
              if (notice) say(notice);
            }
            return;
          }
          say(formatReply(commandText(commandLanguage,'Link is too long for game chat. Search by name on '+new URL(gameLink).hostname+'.','Ссылка не помещается в игровой чат. Найди по названию на '+new URL(gameLink).hostname+'.','Der Link ist für den Spielchat zu lang. Suche nach dem Namen auf '+new URL(gameLink).hostname+'.','链接超出游戏聊天长度限制。请在 '+new URL(gameLink).hostname+' 按名称搜索。'))[0]);
          active.lastReply = Date.now();
          return;
        }
        const page = {};
        const [first, second] = formatReply(data.reply, page);
        if (first) {
          if (!report) {
            remember([first.slice(nickname.length + 2), second?.replace(/^↳ /, '')].filter(Boolean).join(' '), data.dialogue);
            Object.assign(active.conversations.get(conversationKey), { feedbackReceipt: data.feedbackReceipt, remaining: page.remaining });
          }
          active.lastReply = Date.now();
          say(first);
        }
        sendSecond(second);
      } catch (error) {
        if (session === active && !active.stopping && (!active.ownerState || active.ownerState() === 'present')) {
          const reason = error?.name === 'TimeoutError' ? 'timeout'
            : phase === 'response_json' ? 'invalid_response'
              : phase === 'answer_delivery' ? 'delivery_error' : 'network_error';
          saveFailure(phase, response, reason);
          active.lastReply = Date.now();
          reportOutage();
        }
      } finally {
        active.pending = false;
      }
    };
    client.on('message', handleChat);
    client.on('disconnect', reason => {
      if (session !== active || active.stopping) return;
      const message = /password/i.test(reason) ? 'The server rejected the password' :
        active.online ? 'The server disconnected AI Tee' : 'Connection refused or timed out';
      void stop(message, 'error', /password/i.test(reason) ? 'game_password_rejected' :
        /timed out|timeout/i.test(reason) ? 'game_timeout' : 'game_disconnected');
    });
    await client.connect();
  } catch (error) {
    if (session === active) await stop(error.code === 'ENOTFOUND' ? 'Server hostname not found' :
      error.message === 'server_occupied' ? 'AI Tee is already active on this server' :
      error.message === 'access_denied' ? 'Valid DDFile Member access code required' :
      error.message === 'roster_unavailable' ? 'DDFile nickname list is temporarily unavailable' : 'Could not connect', 'error');
  }
}

const trusted = event => event.sender === window?.webContents && event.senderFrame === window.webContents.mainFrame;
let resizeLock;
let checkingConnection = false;
app.whenReady().then(async () => {
  window = new BrowserWindow({
    width:460,height:Math.min(535,screen.getPrimaryDisplay().workArea.height),resizable:false,autoHideMenuBar:true,backgroundColor:'#17181b',title:'DDFile Launcher',icon:here('ai-tee.ico'),
    webPreferences:{preload:here('preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true},
  });
  window.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  window.webContents.on('will-navigate', event => event.preventDefault());
  const liveMirror = createLiveMirror({
    documents: app.getPath('documents'),
    appData: app.getPath('appData'),
    restrictedFolders: [process.env.LOCALAPPDATA, process.env.SystemRoot],
    settingsPath: join(app.getPath('userData'), 'live-mirror.json'),
    script: app.isPackaged ? join(process.resourcesPath, 'ddnet-live-mirror.ps1') : here('ddnet-live-mirror.ps1'),
    notify: value => { if (!window.isDestroyed()) window.webContents.send('live-state', value); },
  });
  await liveMirror.restore();
  let lastAccount = '';
  accountClient=createLauncherAccount({
    path:join(app.getPath('userData'),'launcher-account.json'),cipher:safeStorage,
    openBrowser:url=>shell.openExternal(url),
    notify:value=>{
      if (lastAccount !== (value.account?.id || '')) {
        lastAccount = value.account?.id || '';
        livePublisher.accountChanged();
        if (lastAccount) void livePublisher.restore().catch(() => {});
      }
      if (!window.isDestroyed()) window.webContents.send('account',value);
    },
  });
  const livePublisher = createLivePublisher({
    mirror: liveMirror, getAccess: () => accountClient.liveAccess(),
    recoveryPath: join(app.getPath('userData'), 'live-broadcast.json'),
    notify: value => { if (!window.isDestroyed()) window.webContents.send('live-broadcast', value); },
  });
  let askingAboutLive = false;
  async function confirmLiveStop() {
    if (askingAboutLive) return false;
    askingAboutLive = true;
    try {
      const native = livePublisher.busy();
      if (!native && !await liveMirror.hasOpenBroadcast()) return true;
      const t = (en,ru,de,zh) => commandText(launcherLanguage,en,ru,de,zh);
      const answer = await dialog.showMessageBox(window, {
        type: 'warning',
        message: t('LIVE is still in progress', 'Эфир ещё не завершён', 'LIVE läuft noch', '直播仍在进行'),
        detail: native ? t('End the broadcast and save the replay before leaving.', 'Заверши эфир и сохрани повтор перед выходом.', 'Beende den Stream und speichere die Wiederholung vor dem Schließen.', '退出前结束直播并保存回放。') : t('Stop LIVE on DDFile and wait for the replay to finish before stopping the helper.',
          'Останови эфир на DDFile и дождись сохранения повтора перед отключением помощника.',
          'Beende LIVE auf DDFile und warte, bis die Wiederholung gespeichert ist.',
          '请先在 DDFile 停止直播并等待回放保存。'),
        buttons: [t('Keep running','Оставить включённым','Weiterlaufen lassen','继续运行'),
          native ? t('End broadcast','Завершить эфир','Stream beenden','结束直播') : t('Stop helper','Остановить помощник','Helfer beenden','停止助手')],
        defaultId: 0, cancelId: 0,
      });
      return answer.response === 1;
    } finally { askingAboutLive = false; }
  }
  ipcMain.handle('launcher-language', (event, language) => {
    if (trusted(event) && ['en','ru','de','zh'].includes(language)) launcherLanguage = language;
  });
  ipcMain.handle('live-state', event => trusted(event) ? liveMirror.snapshot() : null);
  ipcMain.handle('live-broadcast-state', event => trusted(event) ? livePublisher.snapshot() : null);
  ipcMain.handle('live-prepare', event => trusted(event) && !closing ? livePublisher.prepare() : null);
  ipcMain.handle('live-publish', (event, input) => trusted(event) && !closing ? livePublisher.start(input) : null);
  ipcMain.handle('live-end', event => trusted(event) && !closing ? livePublisher.stop() : null);
  ipcMain.handle('live-choose-folder', async (event, kind) => {
    if (!trusted(event) || closing || livePublisher.busy() || !['source','folder'].includes(kind)) return null;
    const status = liveMirror.snapshot();
    if (!['idle','error'].includes(status.phase)) return null;
    const result = await dialog.showOpenDialog(window, { properties: ['openDirectory'],
      defaultPath: kind === 'source' ? status.source || join(app.getPath('appData'),'DDNet','demos','auto') : status.folder });
    if (!result.canceled && result.filePaths[0] && !closing) {
      return kind === 'source' ? liveMirror.setSource(result.filePaths[0]) : liveMirror.setFolder(result.filePaths[0]);
    }
    return null;
  });
  ipcMain.handle('live-auto-source', event => {
    if (trusted(event) && !closing && !livePublisher.busy()) return liveMirror.setSource('');
  });
  ipcMain.handle('live-open-folder', async event => {
    if (!trusted(event) || closing) return false;
    const folder = await liveMirror.prepareFolder();
    return Boolean(folder) && !await shell.openPath(folder);
  });
  ipcMain.handle('live-open-site', (event, page) => {
    if (!trusted(event) || closing) return;
    if (page === 'watch') return shell.openExternal('https://ddfile.tw/live');
    if (page === 'guide') return shell.openExternal('https://ddfile.tw/how-it-works#stream-members');
  });
  ipcMain.handle('account-state',event=>trusted(event)?accountClient.snapshot():null);
  ipcMain.handle('account-sign-in',async(event,language)=>{if(!trusted(event)||session||following||(livePublisher.busy()&&livePublisher.snapshot().phase!=='pending'))return;await accountClient.signIn(language);});
  ipcMain.handle('account-refresh',async event=>{if(trusted(event))await accountClient.refresh();});
  ipcMain.handle('account-sign-out',async event=>{if(!trusted(event))return;endFollowing();await Promise.all([stop(),livePublisher.shutdown()]);await liveMirror.stop();await accountClient.signOut();});
  void accountClient.refresh().catch(()=>{});
  ipcMain.handle('fit-content', (event, contentHeight) => {
    if (!trusted(event) || closing || !Number.isInteger(contentHeight) || contentHeight < 100 || contentHeight > 1600) return;
    const bounds = window.getBounds();
    const { y, height: available } = screen.getDisplayMatching(bounds).workArea;
    const titleBar = Math.max(0, bounds.height - window.getContentBounds().height);
    const height = Math.min(available, contentHeight + titleBar + 2);
    const top = Math.max(y, Math.min(bounds.y, y + available - height));
    if (bounds.height !== height || bounds.y !== top) {
      clearTimeout(resizeLock);
      window.setResizable(true);
      window.setBounds({ ...bounds, y: top, height });
      // Let Windows deliver the content resize before fixing the frame size.
      resizeLock = setTimeout(() => {
        if(!window.isDestroyed())window.setResizable(false);
      }, 100);
    }
  });
  ipcMain.handle('connect', async (event, {address,password,code,nickname,guests,follow,language,aiChat,kogCode = ''} = {}) => {
    if (trusted(event) && typeof address === 'string' && address.length <= 260 &&
        typeof password === 'string' && password.length <= 128 &&
        typeof code === 'string' && (!code||/^[\w.-]{1,700}$/.test(code)) &&
        typeof nickname === 'string' && nickname.length <= 32 &&
        Array.isArray(guests) && guests.length <= 8 && guests.every(name => typeof name === 'string' && name.length <= 32)) {
      if (session || following || closing) return;
      launcherLanguage = /^(en|ru|de|zh)$/.test(language || '') ? language : 'en';
      kogCode = normalizeKogCode(kogCode);
      if (kogCode !== '' && !validKogCode(kogCode)) {
        show('error', 'Enter only the KoG in-game login code.');
        return;
      }
      requestedAiChat=aiChat!==false;
      try{if(accountClient.snapshot().account)code=await accountClient.credential();}
      catch{show('error',commandText(launcherLanguage,'Sign in to a verified DDFile account.','Войди в верифицированный аккаунт DDFile.','Melde dich bei einem verifizierten DDFile-Konto an.','请登录已验证的 DDFile 账号。'));return;}
      if(!code)return;
      if (follow === true && !selectedLog && hasDdnetLog(defaultDdnetLog())) selectedLog = defaultDdnetLog();
      if (follow === true && (!selectedLog || !nickname)) {
        show('error', 'Select the DDNet log and enter your in-game name.');
        return;
      }
      if (follow === true) {
        if (await enableFollowing(address.trim(),password,code,nickname,guests,kogCode)) show('waiting', 'Waiting for your next DDNet connection…');
        return;
      }
      void connect(address,password,code,nickname,guests,kogCode);
    }
  });
  ipcMain.handle('choose-ddnet-log', async event => {
    if (!trusted(event) || session || following) return null;
    const defaultLog = defaultDdnetLog();
    const result = await dialog.showOpenDialog(window, {
      defaultPath: selectedLog || defaultLog,
      properties: ['openFile'], filters: [{ name: 'DDNet log', extensions: ['log', 'txt'] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    selectedLog = result.filePaths[0];
    return selectedLog;
  });
  ipcMain.handle('check-connection', async (event, { address, code, nickname, follow } = {}) => {
    if (!trusted(event) || checkingConnection || closing || typeof address !== 'string' || address.length > 260 ||
        typeof nickname !== 'string' || nickname.length > 32 || typeof code !== 'string' || code.length > 700 ||
        typeof follow !== 'boolean') return null;
    checkingConnection = true;
    const active = session;
    const mode = following;
    try {
      const readActive = active?.claimed && !active.stopping;
      // Use the existing session credential in the main process. Never return it through IPC.
      const idleCode = !active ? (accountClient?.snapshot().account
        ? await accountClient.credential().catch(()=> '') : mode?.code || code.trim()) : '';
      const codeValid = /^[\w.-]{1,700}$/u.test(idleCode);
      const request = readActive
        ? () => active.leaseRequest({ action: 'health' }, AbortSignal.any([active.abort.signal, AbortSignal.timeout(8000)]))
        : codeValid ? () => fetch(gameEndpoint, {
          method: 'POST', redirect: 'error',
          headers: { authorization: 'Bearer ' + idleCode, 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'health', sessionVersion: 0 }),
          signal: AbortSignal.timeout(8000),
        }) : null;
      const health = await checkDdfileConnection(request, active && !active.stopping ? 'accessPending' : idleCode ? 'malformedCode' : 'noCode');
      const local = connectionSnapshot({
        active: session, following, follow, address, nickname: following?.nickname || nickname.trim(),
        logReadable: (following || follow) && canReadDdnetLog(selectedLog || defaultDdnetLog()),
      });
      if (active !== session || mode !== following || readActive && active.stopping) {
        return { ...local, access: 'accessUnknown', reply: 'replyNotChecked' };
      }
      return { ...local, ...health };
    } finally {
      checkingConnection = false;
    }
  });
  ipcMain.handle('code', event => {
    if (trusted(event)) return shell.openExternal('https://ddfile.tw/ai-tee');
  });
  const {autoUpdater} = updater;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on('error', () => {});
  let updateVersion;
  ipcMain.handle('version', event => trusted(event) ? app.getVersion() : null);
  ipcMain.handle('check-update', async event => {
    if (!trusted(event)) return null;
    if (!app.isPackaged) return null;
    const result = await autoUpdater.checkForUpdates();
    updateVersion = result?.isUpdateAvailable ? result.updateInfo.version : null;
    return updateVersion;
  });
  ipcMain.handle('download-update', async event => {
    if (!trusted(event) || !updateVersion || closing) return;
    await autoUpdater.downloadUpdate();
    if (closing || !await confirmLiveStop()) return;
    closing = true;
    endFollowing();
    await Promise.all([stop(), livePublisher.shutdown()]);
    await liveMirror.stop();
    await accountClient.close();
    autoUpdater.quitAndInstall(true, true);
  });
  ipcMain.handle('disconnect', event => { if (trusted(event)) { endFollowing(); if (session) return stop(); show('idle', 'Disconnected'); } });
  ipcMain.handle('copy-diagnostic', event => {
    if (!trusted(event) || !lastDiagnostic) return false;
    clipboard.writeText(lastDiagnostic);
    return true;
  });
  window.on('close', event => {
    if (closing) return;
    event.preventDefault();
    void (async () => {
      if (!await confirmLiveStop() || closing) return;
      closing = true;
      endFollowing();
      accountClient.cancel();
      await Promise.all([stop(), livePublisher.shutdown()]);
    await liveMirror.stop();
      await accountClient.close();
      window.destroy();
    })().catch(() => { closing = false; });
  });
  await window.loadFile(here('launcher.html'));
});
app.on('window-all-closed', () => app.quit());
