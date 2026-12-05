import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { createSocket } from 'node:dgram';
import { mkdir, mkdtemp, cp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { createServer as httpServer } from 'node:http';
import { createServer as tcpServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import asar from '@electron/asar';
import { Client } from 'teeworlds';

const execute = promisify(execFile);
const loopback = '127.0.0.1';
const nickname = 'AITSmoke';
const kogTestCode = 'dummy-kog-smoke';
const args = process.argv.slice(2);
const option = name => {
  const at = args.indexOf(name);
  return at < 0 ? '' : args[at + 1];
};
const unpacked = resolve(option('--app-dir') || 'dist/win-unpacked');
assert.equal(process.platform, 'win32', 'The launcher smoke runs on Windows.');
assert.ok(option('--ddnet-dir'), 'Pass --ddnet-dir pointing to an isolated DDNet release directory.');
const ddnet = resolve(option('--ddnet-dir'));
const mapsDirectory = resolve(option('--maps-dir') || join(ddnet, 'data', 'maps'));
const maps = (await readdir(mapsDirectory)).filter(file => /^[\w-]+\.map$/iu.test(file)).sort();
assert.ok(maps.length >= 2, 'Provide at least two DDNet maps for the local map switch.');
const [firstMap, secondMap] = maps.map(file => file.slice(0, -4));
const work = await mkdtemp(join(tmpdir(), 'ai-tee-smoke-'));
const children = [];
const chat = [];
let player;
let colorTarget;
let fixture;

function launch(file, parameters, directory) {
  const child = spawn(file, parameters, { cwd: directory, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const state = { child, output: '', failed: false };
  children.push(state);
  child.on('exit', () => { state.failed = true; });
  child.on('error', error => { state.failed = true; state.output += error.message; });
  for (const stream of [child.stdout, child.stderr]) {
    stream?.on('data', data => { state.output = (state.output + data.toString()).slice(-7000); });
  }
  return state;
}

async function stopProcess(state) {
  if (state.child.pid && state.child.exitCode === null) {
    await execute('taskkill.exe', ['/pid', String(state.child.pid), '/t', '/f'], { windowsHide: true }).catch(() => {});
  }
}

async function until(description, check, timeout = 15000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await check()) return;
    if (children.some(state => state.failed)) throw new Error('A child process exited while waiting for ' + description);
    await delay(175);
  }
  throw new Error('Timed out waiting for ' + description);
}

async function freeUdpPort() {
  const socket = createSocket('udp4');
  try {
    return await new Promise((resolvePort, reject) => {
      socket.once('error', reject);
      socket.bind(0, loopback, () => resolvePort(socket.address().port));
    });
  } finally {
    await new Promise(resolveClose => socket.close(resolveClose));
  }
}

async function freeTcpPort() {
  const server = tcpServer();
  try {
    return await new Promise((resolvePort, reject) => {
      server.once('error', reject);
      server.listen(0, loopback, () => resolvePort(server.address().port));
    });
  } finally {
    await new Promise(resolveClose => server.close(resolveClose));
  }
}

async function verifyStartup() {
  const installer = option('--installer');
  let appDirectory = unpacked;
  if (installer) {
    // NSIS writes user-level app installation data. Run installation only on the disposable CI runner.
    assert.equal(process.env.GITHUB_ACTIONS, 'true', '--installer requires a disposable GitHub runner.');
    appDirectory = join(work, 'installed');
    const previousInstaller = option('--previous-installer');
    if (previousInstaller) {
      await execute(resolve(previousInstaller), ['/S', '/D=' + appDirectory], { windowsHide: true, timeout: 60000 });
      const old = JSON.parse(asar.extractFile(join(appDirectory, 'resources', 'app.asar'), 'package.json'));
      assert.equal(old.version, '0.7.1');
      await execute(resolve(installer), ['/S', '--updated'], { windowsHide: true, timeout: 60000 });
      asar.uncache(join(appDirectory, 'resources', 'app.asar'));
      const current = JSON.parse(asar.extractFile(join(appDirectory, 'resources', 'app.asar'), 'package.json'));
      const source = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'));
      assert.equal(current.version, source.version);
      console.log('DDFile Launcher 0.7.1 upgraded in place.');
    } else await execute(resolve(installer), ['/S', '/D=' + appDirectory], { windowsHide: true, timeout: 60000 });
  }
  const debugPort = await freeTcpPort();
  const exact = launch(join(appDirectory, 'AI Tee.exe'), [
    '--user-data-dir=' + join(work, 'startup-profile'),
    '--remote-debugging-address=' + loopback,
    '--remote-debugging-port=' + debugPort,
  ], appDirectory);
  try {
    await until('the release executable renderer', async () => {
      const pages = await fetch('http://' + loopback + ':' + debugPort + '/json/list', {
        signal: AbortSignal.timeout(1500),
      }).then(response => response.json()).catch(() => []);
      return pages.some(page => page.type === 'page' && page.title === 'DDFile Launcher' && page.url.endsWith('/launcher.html'));
    });
  } finally {
    await stopProcess(exact);
    children.splice(children.indexOf(exact), 1);
  }
  console.log(installer ? 'Release installer and unmodified application startup passed.' : 'Unmodified packaged executable startup passed.');
}

async function setupFixture(state) {
  fixture = httpServer(async (request, response) => {
    const reply = (status, data) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(data));
    };
    try {
      if (request.method === 'GET' && request.url === '/kog-directory') {
        return reply(200, { 'servers-kog': [{ servers: { Gores: [state.address] } }] });
      }
      assert.equal(request.method, 'POST');
      let body = '';
      for await (const chunk of request) {
        body += chunk;
        assert.ok(body.length <= 8192);
      }
      assert.ok(!body.includes(kogTestCode), 'KoG code must stay out of requests to DDFile.');
      if (request.url === '/api/live/launcher') {
        assert.equal(JSON.parse(body).proof, state.accountProof);
        return reply(200, { ticket: 'smoke-live-ticket', players: ['aitsmoke'], userId: '123456782', expiresIn: 900 });
      }
      if (request.url.startsWith('/fixture-live/')) {
        assert.equal(request.headers['x-ddfile-live-ticket'], 'smoke-live-ticket');
        const replay = request.headers['x-ddfile-live-replay'];
        const command = request.url.split('/').at(-1);
        if (command === 'claim') {
          const payload = JSON.parse(body);
          assert.equal(payload.title, 'Fixture test stream');
          assert.equal(payload.playerId, 'aitsmoke');
          assert.equal(payload.test, true);
          state.broadcast = replay;
          return reply(200, { replayId: replay, test: true, live: { startedAt: Math.floor(Date.now()/1000) } });
        }
        assert.equal(replay,state.broadcast);
        if (command === 'snapshot') {
          assert.ok(body.includes('TWDEMO'));
          state.snapshot = true;
          return reply(200, { live: { mapName: 'Launcher smoke' } });
        }
        if (command === 'release') {
          state.broadcastReleased = true;
          return reply(200, { ok: true });
        }
        assert.equal(command, 'heartbeat');
        return reply(200, {});
      }
      const input = JSON.parse(body);
      if(request.url==='/account') {
        assert.match(input.proof,/^[a-f0-9]{64}$/u);
        if(input.action==='logout'){state.accountLoggedOut=true;return reply(200,{ok:true});}
        if(state.accountProof)assert.equal(input.proof,state.accountProof);
        state.accountProof=input.proof;
        if(input.action==='status')state.accountRestored=true;
        return reply(200,{account:{id:'123456782',name:nickname,verified:true,staff:false,aiChat:true,dailyLimit:1000},code:'local-smoke-code'});
      }
      assert.equal(request.url, '/game');
      assert.equal(input.server, state.address);
      assert.equal(input.sessionVersion, 1);
      if (input.action === 'claim') {
        assert.equal(input.ownerNickname, nickname);
        assert.equal(input.aiChat,true);
        state.claims += 1;
        return reply(200, { nicks: [nickname], memberNicks: [nickname], session: 'local-smoke-session',aiChat:true,renewAfter:120 });
      }
      if (input.action === 'release') {
        state.releases += 1;
        return reply(200, {});
      }
      if (input.action === 'renew') return reply(200, {});
      if (input.action === 'roster') return reply(200, { nicks: [nickname], memberNicks: [nickname], session: 'local-smoke-session' });
      if (input.action === 'health') {
        state.health += 1;
        const ready = state.health === 1;
        return reply(ready ? 200 : 503, { ok: ready, access: 'valid', reply: ready ? 'ready' : 'unavailable' });
      }
      assert.equal(input.nickname, nickname);
      const step = state.pending.shift();
      assert.ok(step, 'Unexpected forwarded question');
      assert.equal(input.question, step.question);
      if (step.map) assert.equal(input.mapName, step.map);
      if (step.commandLanguage) assert.equal(input.commandLanguage, step.commandLanguage);
      if (step.commandClan) assert.equal(input.commandClan,step.commandClan);
      if (step.previousQuestion) assert.equal(input.history.at(-2)?.content, step.previousQuestion);
      if (step.feedbackReceipt) assert.equal(input.feedbackReceipt, step.feedbackReceipt);
      if (step.priorDialogue) assert.deepEqual(input.dialogue, step.priorDialogue);
      if (step.private) {
        assert.deepEqual(input.history, []);
        assert.equal(input.dialogue, null);
      }
      if (step.status === 503) {
        response.writeHead(503, { 'content-type': 'text/plain', 'cf-ray': 'fixture-WAW' });
        response.end('error code: 1102');
        return;
      }
      return step.status ? reply(step.status, { error: 'fixture_unavailable' })
        : reply(200, { reply: step.reply, feedbackReceipt: step.receipt, dialogue: step.dialogue, mapLink:step.mapLink, mapLinkRetry:step.mapLinkRetry,skinLink:step.skinLink });
    } catch (error) {
      state.errors.push(error.message);
      return reply(500, { error: 'invalid_smoke_exchange' });
    }
  });
  await new Promise((ready, reject) => {
    fixture.once('error', reject);
    fixture.listen(0, loopback, ready);
  });
  return 'http://' + loopback + ':' + fixture.address().port + '/game';
}

async function prepareTransportCopy(endpoint, address) {
  const clone = join(work, 'transport-app');
  await cp(unpacked, clone, { recursive: true });
  const resources = join(clone, 'resources');
  const bundle = join(resources, 'app.asar');
  const appFolder = join(resources, 'app');
  asar.extractAll(bundle, appFolder);
  const launcherFile = join(appFolder, 'launcher.mjs');
  const launcher = await readFile(launcherFile, 'utf8');
  const origin = "const gameEndpoint = 'https://ddfile.tw/api/discord/ai-tee-game';";
  assert.ok(launcher.includes(origin), 'Launcher API fixture replacement no longer matches.');
  const fillForm = fields => {
    for (const [name, value] of Object.entries(fields)) document.getElementById(name).value = value;
    document.querySelector('form').requestSubmit();
  };
  const checkConnection = async () => {
    const status = document.querySelector('#status');
    for (let i = 0; status.dataset.state !== 'online' && i < 100; i += 1) await new Promise(resolve => setTimeout(resolve, 100));
    if (status.dataset.state !== 'online') throw new Error('Launcher UI did not become online before the connection check.');
    document.querySelector('#check-connection').click();
    const results = document.querySelector('#connection-results');
    for (let i = 0; results.hidden && i < 100; i += 1) await new Promise(resolve => setTimeout(resolve, 100));
    const tones = Object.fromEntries(Array.from(results.querySelectorAll('[data-health-field]'), field =>
      [field.dataset.healthField, field.dataset.tone]));
    document.querySelector('#close-connection').click();
    return tones;
  };
  const checkFooter = async () => {
    const { labels, connectionCopy } = await import('./launcher-copy.js');
    const footer = document.querySelector('.launcher-footer');
    if (!footer) return false;
    const updates = document.querySelector('#updates');
    const connection = document.querySelector('#check-connection');
    const status = document.querySelector('#update-status');
    const language = document.querySelector('#language');
    const follow = document.querySelector('#follow');
    const diagnostic = document.querySelector('#copy-diagnostic');
    const originals = [updates, connection, status].map(node => node.textContent);
    const originalLanguage = language.value;
    const originalFollow = follow.checked;
    const originalDiagnostic = diagnostic.hidden;
    const options = document.querySelector('#connection-options');
    const originalOptions = options.open;
    const main = document.querySelector('main');
    const liveSettings = document.querySelector('#live-settings');
    const tabAi = document.querySelector('#tab-ai');
    const tabLive = document.querySelector('#tab-live');
    const fit = async () => {
      for (let tick = 0; tick < 50; tick++) {
        const height = Math.ceil(main.getBoundingClientRect().height);
        if (window.innerHeight >= height && window.innerHeight <= height + 4) return true;
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      return false;
    };
    try {
      if (!await fit()) return { initialHeight: window.innerHeight, content: main.offsetHeight };
      const compactHeight = window.innerHeight;
      diagnostic.hidden = false;
      for (const [following, expanded] of [[false, false], [true, true], [false, true]]) {
        follow.checked = following;
        follow.dispatchEvent(new Event('change'));
        options.open = expanded;
        for (const locale of Object.keys(labels)) {
          language.value = locale;
          language.dispatchEvent(new Event('change'));
          updates.textContent = labels[locale].download + ' 0.123.456';
          connection.textContent = connectionCopy[locale].check;
          for (const key of ['latest', 'failed']) {
            status.textContent = labels[locale][key];
            const fitted = await fit();
            const [left, right, frame] = [status, updates, footer].map(node => node.getBoundingClientRect());
            const check = connection.getBoundingClientRect();
            if (!(fitted && check.width === right.width && check.height === right.height && check.right === right.right &&
              left.left >= frame.left && left.right <= right.left && right.right <= frame.right &&
              frame.bottom <= innerHeight && document.documentElement.scrollWidth === document.documentElement.clientWidth &&
              document.documentElement.scrollHeight === document.documentElement.clientHeight &&
              (!expanded || window.innerHeight > compactHeight))) {
              return { locale, key, following, expanded, fitted, compactHeight, viewport: [window.innerWidth, window.innerHeight],
                content: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], footerBottom: frame.bottom };
            }
          }
        }
      }
      tabLive.click();
      liveSettings.open = true;
      for (const locale of Object.keys(labels)) {
        language.value = locale;
        language.dispatchEvent(new Event('change'));
        if (!await fit() || document.documentElement.scrollHeight !== window.innerHeight ||
            document.documentElement.scrollWidth !== document.documentElement.clientWidth) return { live: true, locale };
      }
      return true;
    } finally {
      liveSettings.open = false;
      tabAi.click();
      diagnostic.hidden = originalDiagnostic;
      follow.checked = originalFollow;
      follow.dispatchEvent(new Event('change'));
      options.open = originalOptions;
      language.value = originalLanguage;
      language.dispatchEvent(new Event('change'));
      [updates, connection, status].forEach((node, index) => { node.textContent = originals[index]; });
      await fit();
    }
  };
  const connectScript = '(' + fillForm.toString() + ')(' + JSON.stringify({ address, code: '', nickname }) + ')';
  const kogConnectScript = '(' + fillForm.toString() + ')(' + JSON.stringify({ address, code: '', nickname, 'kog-code': '/login ' + kogTestCode }) + ')';
  const healthScript = '(' + checkConnection.toString() + ')()';
  const footerScript = '(' + checkFooter.toString() + ')()';
  const summaryScript = 'document.querySelector("#status [data-service]")?.dataset.service || ""';
  const control = join(work, 'transport-control.json');
  const healthOutput = join(work, 'transport-health.json');
  const uiAction = `
    const actionFile = ${JSON.stringify(control)};
    let commandNumber = 0;
    const drive = setInterval(() => {
      if (!window || window.isDestroyed() || window.webContents.isLoadingMainFrame() ||
          !window.webContents.getURL().endsWith('/launcher.html')) return;
      let command;
      try { command = JSON.parse(readFileSync(actionFile, 'utf8')); } catch { return; }
      if (command.number <= commandNumber) return;
      commandNumber = command.number;
      if(command.action==='quit'){window.close();return;}
      const source = command.action === 'connect' ? ${JSON.stringify(connectScript)}
        : command.action === 'connect-kog' ? ${JSON.stringify(kogConnectScript)}
        : command.action === 'account-login' ? '(async()=>{await window.tee.signIn("ru");return window.tee.account();})()'
        : command.action === 'account-state' ? '(async()=>{for(let i=0;i<100;i++){const a=await window.tee.account();if(a.account)return a;await new Promise(r=>setTimeout(r,100));}return window.tee.account();})()'
        : command.action === 'health' ? ${JSON.stringify(healthScript)}
          : command.action === 'footer' ? ${JSON.stringify(footerScript)}
            : command.action === 'summary' ? ${JSON.stringify(summaryScript)}
            : command.action === 'live-start' ? 'document.getElementById("tab-live").click();document.getElementById("live-toggle").click()'
            : command.action === 'live-publish' ? 'document.getElementById("live-title").value="Fixture test stream";document.getElementById("live-test").checked=true;document.getElementById("live-toggle").click()'
            : command.action === 'live-stop'  ? 'document.getElementById("live-toggle").click()'
            : command.action === 'live-state' ? '(async()=>{for(let i=0;i<60;i++){const current=await window.tee.liveState();if(["ready","error"].includes(current.phase))return current;await new Promise(r=>setTimeout(r,120));}return window.tee.liveState();})()'
            : command.action === 'ai-tab' ? 'document.getElementById("tab-ai").click()' : 'document.getElementById("disconnect").click()';
      void window.webContents.executeJavaScript(source).then(result => {
        if (['health', 'footer', 'summary','account-login','account-state','live-state'].includes(command.action)) writeFileSync(${JSON.stringify(healthOutput)}, JSON.stringify({ number: command.number, result }));
      }).catch(error => console.error(error.message));
    }, 100);
    app.once('before-quit', () => clearInterval(drive));
  `;
  const accountFile=join(appFolder,'launcher-account.mjs');
  const accountSource=await readFile(accountFile,'utf8');
  await writeFile(accountFile,accountSource.replace("const accountEndpoint='https://ddfile.tw/api/ai-tee/account';",'const accountEndpoint='+JSON.stringify(new URL('/account',endpoint).href)+';'));
  const kogDirectory = 'const isKogServer = createKogDirectory();';
  assert.ok(launcher.includes(kogDirectory), 'KoG directory fixture replacement no longer matches.');
  const localDirectory = JSON.stringify(new URL('/kog-directory', endpoint).href);
  await writeFile(launcherFile, launcher.replace(origin, 'const gameEndpoint = ' + JSON.stringify(endpoint) + ';')
    .replace(kogDirectory, 'const isKogServer = createKogDirectory((_url, options) => fetch(' + localDirectory + ', options));')
    .replace('restrictedFolders: [process.env.LOCALAPPDATA, process.env.SystemRoot],', 'restrictedFolders: [],')
    .replace('mirror: liveMirror, getAccess:', 'mirror: liveMirror, endpoint: ' + JSON.stringify(new URL('/fixture-live/', endpoint).href) + ', getAccess:')
    .replace('openBrowser:url=>shell.openExternal(url)','openBrowser:async()=>{}') + '\n' + uiAction);
  await rm(bundle);
  const html = await readFile(join(appFolder, 'launcher.html'), 'utf8');
  return { clone, control, healthOutput, hasHealth: launcher.includes("ipcMain.handle('check-connection'"),
    hasFooterGrid: html.includes('class="launcher-footer"'), hasSummary: launcher.includes('connectionSummary(session)') };
}

try {
  await verifyStartup();
  const port = await freeUdpPort();
  const address = loopback + ':' + port;
  const state = { address, claims: 0, releases: 0, health: 0, errors: [], pending: [] };
  const endpoint = await setupFixture(state);
  const serverDirectory = join(work, 'server');
  await mkdir(join(serverDirectory, 'maps'), { recursive: true });
  for (const name of [firstMap, secondMap]) await cp(join(mapsDirectory, name + '.map'), join(serverDirectory, 'maps', name + '.map'));
  await writeFile(join(serverDirectory, 'storage.cfg'), 'add_path $CURRENTDIR\n');
  const rconPassword = 'local-ai-tee-smoke';
  await writeFile(join(serverDirectory, 'autoexec_server.cfg'), [
    'bindaddr ' + loopback, 'sv_port ' + port, 'sv_map ' + firstMap, 'sv_name AI Tee release smoke',
    'sv_register 0', 'sv_sixup 0', 'sv_spamprotection 0', 'sv_rcon_password ' + rconPassword,
    'stdout_output_level 2',
  ].join('\n') + '\n');
  const ddnetServer = launch(join(ddnet, 'DDNet-Server.exe'), [], serverDirectory);
  await until('local DDNet map startup', () => /found \d+ maps for maplist/iu.test(ddnetServer.output), 15000);
  let playerOnline = false;
  player = new Client(loopback, port, nickname, { identity: {
    name: nickname, clan: 'OwnerClan', skin: 'default', country: -1, use_custom_color: 0, color_body: 0, color_feet: 0,
  } });
  let currentMap;
  player.on('map_change', ({ map_name }) => { currentMap = map_name; });
  player.on('connected', () => { playerOnline = true; });
  player.on('message', message => chat.push(message));
  await player.connect();
  await until('local DDNet player', () => playerOnline && currentMap === firstMap);
  const colorIdentity={name:'ColorTarget',clan:'ToolClan',skin:'unlisted_colors_68',country:-1,use_custom_color:1,color_body:1572863,color_feet:0xff807f};
  colorTarget=new Client(loopback,port,colorIdentity.name,{identity:colorIdentity});
  let colorOnline=false;colorTarget.on('connected',()=>{colorOnline=true;});
  await colorTarget.connect();await until('unknown-skin color target',()=>colorOnline);

  const { clone, control, healthOutput, hasHealth, hasFooterGrid, hasSummary } = await prepareTransportCopy(endpoint, address);
  const liveSource = join(work, 'Recorded demos');
  const liveOutbox = join(work, 'DDNet-live');
  await mkdir(liveSource);
  await mkdir(join(work, 'transport-profile'));
  await writeFile(join(work, 'transport-profile', 'live-mirror.json'), JSON.stringify({ source: liveSource, folder: liveOutbox }));
  const playerDemo = 'Launcher smoke_2026-01-01_00-00-00.demo';
  const demo = Buffer.alloc(4096, 7);
  demo.write("TWDEMO");
  await writeFile(join(liveSource, playerDemo), demo);
  let transport = launch(join(clone, 'AI Tee.exe'), [
    '--user-data-dir=' + join(work, 'transport-profile'), '--disable-background-timer-throttling',
  ], clone);
  const issue = async (action, number) => writeFile(control, JSON.stringify({ action, number }));
  let commandNumber=1;
  await issue('account-login',commandNumber);
  await until('Windows protected account sign-in',async()=>{
    const snapshot=await readFile(healthOutput,'utf8').then(JSON.parse).catch(()=>null);
    if(snapshot?.number!==commandNumber)return false;
    assert.equal(snapshot.result.account.id,'123456782');assert.equal(snapshot.result.account.aiChat,true);
    assert.ok(!JSON.stringify(snapshot).includes(state.accountProof));return true;
  });
  const savedAccount=await readFile(join(work,'transport-profile','launcher-account.json'),'utf8');
  assert.ok(!savedAccount.includes(state.accountProof));assert.match(JSON.parse(savedAccount).encrypted,/^[A-Za-z0-9+/=]+$/u);
  await issue('quit',++commandNumber);
  // Let Chromium flush the Windows encryption key and profile on a normal exit.
  await Promise.race([new Promise(r=>transport.child.once('exit',r)),delay(10000)]);
  assert.notEqual(transport.child.exitCode,null,'Launcher did not exit normally.');
  children.splice(children.indexOf(transport),1);
  await issue('account-state',++commandNumber);
  transport=launch(join(clone,'AI Tee.exe'),['--user-data-dir='+join(work,'transport-profile'),'--disable-background-timer-throttling'],clone);
  await until('remembered account after application restart',async()=>{
    const snapshot=await readFile(healthOutput,'utf8').then(JSON.parse).catch(()=>null);
    if(snapshot?.number!==commandNumber||!snapshot.result.account)return false;
    assert.equal(snapshot.result.account.id,'123456782');assert.equal(state.accountRestored,true);return true;
  }).catch(async error=>{const state=await readFile(healthOutput,'utf8').then(JSON.parse).catch(()=>null);console.error('Remembered account state',state);throw error;});
  console.log('Packaged Windows sign-in survived restart; protected storage and renderer never exposed the proof.');
  await issue('connect', ++commandNumber);
  const botPresent = () => player.SnapshotUnpacker.AllObjClientInfo.some(row => row.name === 'AI Tee');
  await until('launcher in the DDNet player list', () => state.claims === 1 && botPresent());
  if (hasFooterGrid) {
    const expected = ++commandNumber;
    await issue('footer', expected);
    await until('localized footer layout', async () => {
      const layout = await readFile(healthOutput, 'utf8').then(JSON.parse).catch(() => null);
      if (layout?.number !== expected) return false;
      assert.equal(layout.result, true, JSON.stringify(layout.result));
      return true;
    });
    console.log('Packaged launcher footer fits all four locales.');
  }
  await issue('live-start', ++commandNumber);
  await until('packaged LIVE helper mirrors a demo', async () => {
    const copied = await readFile(join(liveOutbox, 'live.demo')).catch(() => null);
    return copied?.length === 4096 && copied.subarray(0, 6).toString() === 'TWDEMO';
  });
  assert.equal(state.releases, 0);
  assert.ok(botPresent());
  const mirrorState = ++commandNumber;
  await issue('live-state', mirrorState);
  await until('launcher reports the LIVE recording', async () => {
    const result = await readFile(healthOutput, 'utf8').then(JSON.parse).catch(() => null);
    if (result?.number !== mirrorState) return false;
    assert.equal(result.result?.phase, 'ready', JSON.stringify(result.result));
    assert.equal(result.result.bytes, 4096);
    assert.equal(result.result.file, playerDemo);
    return true;
  });
  if (state.broadcast) throw Error('Preparing LIVE must not start a broadcast.');
  await issue('live-publish', ++commandNumber);
  await until('native launcher publishes a test snapshot', () => state.snapshot === true);
  await issue('live-stop', ++commandNumber);
  await until('native launcher releases the test stream', () => state.broadcastReleased === true);
  await until('LIVE helper exits through its stop signal', async () => {
    try { await readFile(join(liveOutbox,'mirror-status.json')); return false; }
    catch { return true; }
  });
  assert.ok(botPresent());
  await issue('ai-tab', ++commandNumber);
  console.log('Packaged LIVE prepared the recording, streamed a test snapshot and ended while AI Tee stayed connected.');
  if (hasHealth) {
    for (const replyTone of ['pass', 'fail']) {
      const expected = ++commandNumber;
      await issue('health', expected);
      await until('connection check result', async () => {
        const status = await readFile(healthOutput, 'utf8').then(JSON.parse).catch(() => null);
        if (status?.number !== expected) return false;
        assert.equal(status.result.connection, 'pass');
        assert.equal(status.result.access, 'pass');
        assert.equal(status.result.reply, replyTone);
        return true;
      });
    }
    console.log('Packaged connection check kept DDNet and DDFile reply status separate.');
  } else {
    assert.ok(!option('--installer'), 'The new release is missing the connection check.');
  }
  await delay(1600);
  async function localCommand(prompt, expected, whisper = false, speaker = player) {
    await delay(10000);
    const start = chat.length, queued = state.pending.length;
    speaker.game.Say((whisper ? '/w "AI Tee" ' : 'AI Tee: ') + prompt);
    await until('local command ' + prompt, () => chat.slice(start).some(row =>
      (whisper ? row.team === 3 : row.author?.ClientInfo?.name === 'AI Tee') && expected.test(row.message)));
    assert.equal(state.pending.length,queued);
    assert.equal(state.errors.length,0,state.errors.join('; '));
    return start;
  }
  await localCommand('67', /67$/u);
  await localCommand('/67', /67$/u,true);
  await localCommand('/help', /Use \/cmdlist/u);
  await localCommand('/команды', /Статистика|Инструменты/u);
  await localCommand('/помощь', /Список: \/команды/u);
  await localCommand('/язык русский', /Язык команд: RU/u);
  await localCommand('/help stats', /DDNet player overview/u, false, colorTarget);
  await localCommand('/помощь статистика', /Обзор игрока DDNet/u, false, colorTarget);
  await localCommand('/help stats', /DDNet player overview/u, false, colorTarget);
  await localCommand('/sprache deutsch', /Befehlssprache: DE/u, false, colorTarget);
  await localCommand('/help stats', /Обзор игрока DDNet/u);
  await localCommand('/语言 自动', /指令语言：自动/u, false, colorTarget);
  await localCommand('/help stats', /DDNet player overview/u, false, colorTarget);
  await localCommand('/команды статистика', /Статистика:.*\/ранг/u);
  await localCommand('/help playtime', /Плейтайм/u);
  await localCommand('/ещё', /Явно:/u);
  await localCommand('/noSuchCommand', /Неизвестная команда/u, true);
  await localCommand('/таймер 20 секунд', /Таймер запущен/u, true);
  await localCommand('/таймер отмена', /Таймер отменён/u, true);
  await localCommand('/секундомер старт', /Секундомер запущен/u, true);
  await localCommand('/skin ColorTarget', /unlisted_colors_68.*пользовательские цвета/u);
  const colorStart=await localCommand('/skin colors ColorTarget', /Тело.*Hue 32\.5° \(023\)/u,true);
  await until('private feet color',()=>chat.slice(colorStart).some(row=>row.team===3&&/Ноги.*Hue 360\.0° \(255\)/u.test(row.message)));
  assert.ok(!chat.slice(colorStart).some(row=>row.team===0&&/Hue 32\.5|Hue 360\.0/u.test(row.message)));
  colorTarget.game.ChangePlayerInfo({...colorIdentity,use_custom_color:0});
  await localCommand('/colors ColorTarget', /цвета скина по умолчанию/u);
  await localCommand('/clan ColorTarget', /ColorTarget.*Клан: ToolClan/u);
  await localCommand('/帮助 颜色', /当前身体和脚/u);
  await localCommand('/help stats', /Обзор игрока DDNet/u);
  console.log('Packaged four-language commands and arguments passed; two-player AUTO/preference and one-reply languages stayed isolated.');

  async function expectSummary(expected) {
    const number = ++commandNumber;
    await issue('summary', number);
    await until('connection summary ' + expected, async () => {
      const check = await readFile(healthOutput, 'utf8').then(JSON.parse).catch(() => null);
      if (check?.number !== number) return false;
      assert.equal(check.result, expected);
      return true;
    });
  }
  if (hasSummary) await expectSummary('replyNotChecked');

  const question = 'What is the fixture record?';
  const dialogue = { kind: 'record', map: firstMap };
  async function exchange(prompt, step, whisper = false) {
    const start = chat.length;
    state.pending.push(step);
    player.game.Say((whisper ? '/w "AI Tee" ' : 'AI Tee: ') + prompt);
    await until('DDNet chat reply to ' + prompt, () => {
      assert.deepEqual(state.errors, []);
      return chat.slice(start).some(row => row.message.includes(step.reply) && (whisper
        ? row.team === 3 && row.message.startsWith('AI Tee: ')
        : row.team === 0 && row.author?.ClientInfo?.name === 'AI Tee'));
    }, 12000);
    if (whisper) assert.ok(!chat.slice(start).some(row => row.team === 0 && row.message.includes(step.reply)));
    assert.equal(state.pending.length, 0);
    // The release client intentionally rate-limits regular answers.
    await delay(4800);
  }
  await exchange('/top', {question:'/top',reply:'Top five fixture.',commandLanguage:'ru'});
  await exchange('/teamtop5 '+firstMap, {question:'/teamtop5 '+firstMap,reply:'Team top five fixture.',commandLanguage:'ru'});
  await exchange('/points Solo Cireme', {question:'/points Solo Cireme',reply:'Category points fixture.',commandLanguage:'ru'});
  await exchange('/ранкпоинты Cireme соло', {question:'/ранкпоинты Cireme соло',reply:'Category rank points fixture.',commandLanguage:'ru'});
  await exchange('/вики Hook', {question:'/вики Hook',reply:'Wiki source fixture.',commandLanguage:'ru'});
  await exchange('/версия tclient', {question:'/версия tclient',reply:'Client release fixture.',commandLanguage:'ru'});
  await exchange('/стримы сейчас', {question:'/стримы сейчас',reply:'Live channels fixture.',commandLanguage:'ru'});
  await exchange('/rankpoints Cireme', { question:'/rankpoints Cireme', reply:'Command Rank points fixture.', commandLanguage:'ru' });
  await exchange('/teampoints Cireme', { question:'/teampoints Cireme', reply:'Command Team points fixture.', commandLanguage:'ru' }, true);
  await exchange('/cp me vs Player cp=1-3', { question:'/cp me vs Player cp=1-3', reply:'Saved CP fixture.', commandLanguage:'ru' });
  const listDialogue={kind:'game-command-list',actor:nickname,command:'maps',args:'Starkiller solo',offset:0,excluded:[],shown:'',hasMore:true,at:Date.now()};
  await exchange('/maps Starkiller solo', { question:'/maps Starkiller solo', reply:'Map list fixture.', dialogue:listDialogue, commandLanguage:'ru' });
  await exchange('/more', { question:'/more', reply:'Next maps fixture.', priorDialogue:listDialogue, commandLanguage:'ru' });
  const watchDialogue={kind:'game-command-watch',actor:nickname,args:'ddnet anima',map:'Anima',choices:['a'.repeat(64),'b'.repeat(64)],at:Date.now()};
  await exchange('/watch ddnet anima', { question:'/watch ddnet anima', reply:'Watch menu fixture.', dialogue:watchDialogue, commandLanguage:'ru' });
  await exchange('2', { question:'2', reply:'https://ddnet.org/watch/?uuid=11111111-1111-4111-8111-111111111111', mapLink:'https://ddnet.org/watch/?uuid=11111111-1111-4111-8111-111111111111', priorDialogue:watchDialogue, commandLanguage:'ru' });
  const skinDialogue={kind:'game-command-skin',actor:nickname,args:'by +KZ',offset:0,excluded:[],shown:['skin:'+'a'.repeat(64)],hasMore:false,at:Date.now()};
  await exchange('/skin by +KZ', { question:'/skin by +KZ', reply:'Skin author fixture.',dialogue:skinDialogue,commandLanguage:'ru' },true);
  await exchange('/skin 1', {question:'/skin 1',reply:'https://ddnet.org/skins/skin/default.png',skinLink:'https://ddnet.org/skins/skin/default.png',priorDialogue:skinDialogue,commandLanguage:'ru'},true);
  await exchange('/map ddnet anima',{question:'/map ddnet anima',reply:'Map detail fixture.',commandLanguage:'ru'});
  await exchange('/mapstats anima records',{question:'/mapstats anima records',reply:'Map stats fixture.',commandLanguage:'ru'});
  await exchange('/progress solo',{question:'/progress solo',reply:'Progress fixture.',commandLanguage:'ru'});
  await exchange('/активность сегодня',{question:'/активность сегодня',reply:'Daily activity fixture.',commandLanguage:'ru'});
  const partnerDialogue={kind:'game-command-tool',actor:nickname,command:'partners',args:'',offset:0,hasMore:true,at:Date.now()};
  await exchange('/partners',{question:'/partners',reply:'Partner list fixture.',dialogue:partnerDialogue,commandLanguage:'ru'});
  await exchange('/more',{question:'/more',reply:'Next partners fixture.',priorDialogue:partnerDialogue,commandLanguage:'ru'});
  await exchange('/clan online',{question:'/clan online',reply:'Online clan fixture.',commandClan:'OwnerClan',commandLanguage:'ru'});
  await localCommand('/reset', /Контекст диалога сброшен/u, true);
  await exchange(question, { question, reply: 'Fixture record: 12.34.', map: firstMap, dialogue, receipt: 'fixture-public-answer' });
  if (hasSummary) await expectSummary('replyWorking');
  await exchange('I meant this map', { question: 'I meant this map', reply: 'Fixture map correction.', previousQuestion: question,
    priorDialogue: dialogue, map: firstMap, receipt: 'fixture-corrected-answer' });
  await exchange('report - wrong time', { question: 'report - wrong time', reply: 'Answer reported.', feedbackReceipt: 'fixture-corrected-answer' });
  await exchange('When did that happen?', { question: 'When did that happen?', map: firstMap, private: true, reply: 'Fixture private reply.' }, true);
  if (hasSummary) {
    const outage = 'Can you check the service?';
    await exchange(outage, { question: outage, status: 503, reply: 'DDFile is temporarily unavailable.' });
    await expectSummary('replyUnavailable');
    // exchange already waits 4.8 s. Send the retry inside the 10 s cooldown,
    // rather than adding another delay that races its expiry on slower runners.
    const firstRepeat = chat.length;
    player.game.Say('AI Tee: ' + outage);
    await delay(5500);
    assert.ok(!chat.slice(firstRepeat).some(row => row.author?.ClientInfo?.name === 'AI Tee'
      && /temporarily unavailable/.test(row.message)), 'Outage retry must not spam another chat notice');
  }

  let authenticated = false;
  player.rcon.on('rcon_auth_status', result => { authenticated = result.AuthLevel > 0; });
  player.rcon.auth(rconPassword);
  await until('local map-switch authentication', () => authenticated);
  player.rcon.rcon('sv_map ' + secondMap);
  await until('second DDNet map', () => currentMap === secondMap && botPresent());
  await delay(1500);
  await exchange(question, { question, reply: 'Fixture second map reply.', map: secondMap });
  if (hasSummary) await expectSummary('replyWorking');
  await issue('disconnect', ++commandNumber);
  await until('launcher disconnect and lease release', () => state.releases === 1 && !botPresent());
  await issue('connect', ++commandNumber);
  await until('launcher reconnect', () => state.claims === 2 && botPresent());
  assert.equal(transport.failed, false);
  console.log('Packaged DDNet transport passed: public chat, follow-up, feedback, /w, map switch and reconnect.');

  await issue('disconnect', ++commandNumber);
  await until('DDNet session released before KoG connect', () => state.releases === 2 && !botPresent());
  let loginLog = '';
  let loginReceived = false;
  ddnetServer.child.stdout.on('data', chunk => {
    loginLog = (loginLog + chunk).slice(-4096);
    if (loginLog.includes('used /login ' + kogTestCode)) loginReceived = true;
  });
  await issue('connect-kog', ++commandNumber);
  await until('local KoG command processed', () =>
    state.claims === 3 && botPresent() && loginReceived);
  const botTeam = () => {
    const snapshot = player.SnapshotUnpacker;
    const bot = snapshot.AllObjClientInfo.find(row => row.name === 'AI Tee');
    return bot && snapshot.AllObjPlayerInfo.find(row => row.client_id === bot.id)?.team;
  };
  player.rcon.rcon('say [Accounts] Your login request is now being processed. Please wait.');
  player.game.Say('[Accounts] Welcome back, Fixture!');
  await delay(750);
  assert.equal(botTeam(), 0, 'Only KoG server chat can acknowledge the login.');
  player.rcon.rcon('say [Accounts] Welcome back, Fixture!');
  await until('KoG spectator confirmed', () => botTeam() === -1);
  await expectSummary('replyNotChecked');
  assert.ok(!chat.some(row => row.message.includes(kogTestCode)));
  await issue('disconnect', ++commandNumber);
  await until('KoG session released', () => state.releases === 3 && !botPresent());
  console.log('Packaged KoG transport passed: code stays out of DDFile requests and public chat; server acknowledgement and spectator snapshot required.');
} catch (error) {
  for (const state of children) if (state.output) console.error(state.output);
  for (const row of chat.slice(-16)) console.error('DDNet chat', row.team, row.author?.ClientInfo?.name || 'server', row.message);
  throw error;
} finally {
  if (colorTarget) await colorTarget.Disconnect().catch(() => {});
  if (player) await player.Disconnect().catch(() => {});
  for (const state of children.reverse()) await stopProcess(state);
  if (fixture) await new Promise(complete => fixture.close(complete));
  const resolvedWork = await realpath(work);
  assert.equal(dirname(resolvedWork), await realpath(tmpdir()));
  assert.match(basename(resolvedWork), /^ai-tee-smoke-[a-z0-9]+$/iu);
  await rm(resolvedWork, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
}
