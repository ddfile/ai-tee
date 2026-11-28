import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { basename, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const origin = 'http://127.0.0.1:18454';
const packageFile = 'package.json';
const installDir = join(process.env.LOCALAPPDATA, 'Programs', 'ddfile-ai-tee-game');
const original = JSON.parse(await readFile(packageFile, 'utf8'));
const config = { ...original, build: { ...original.build, publish: { provider: 'generic', url: origin } } };
const launcher = await readFile('launcher.mjs', 'utf8');
await writeFile('launcher.mjs', launcher.replace('let window, session;', 'app.commandLine.appendSwitch("remote-debugging-port", "18455");\nlet window, session;'));

function build(version, output) {
  const result = spawnSync(process.execPath, [
    'node_modules/electron-builder/cli.js', '--win', 'nsis', '--x64', '--publish', 'never',
    '--config.compression=store', '--config.directories.output=' + output,
    '--config.extraMetadata.version=' + version,
  ], { stdio: 'inherit' });
  assert.equal(result.status, 0, 'NSIS build: ' + version);
}

async function until(label, read, timeout = 60000) {
  const deadline = Date.now() + timeout;
  do {
    try {
      const result = await read();
      if (result) return result;
    } catch {}
    await delay(300);
  } while (Date.now() < deadline);
  throw Error('Timed out: ' + label);
}

async function attach() {
  const page = await until('launcher window', async () => (await (await fetch('http://127.0.0.1:18455/json/list')).json()).find(target => target.url.endsWith('launcher.html')));
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  return {
    ws,
    evaluate(expression) {
      return new Promise((resolve, reject) => {
        const request = ++id;
        const complete = () => {
          clearTimeout(timer);
          ws.removeEventListener('message', listener);
        };
        const listener = event => {
          const message = JSON.parse(event.data);
          if (message.id !== request) return;
          complete();
          if (message.error || message.result.exceptionDetails) reject(Error(JSON.stringify(message.error || message.result.exceptionDetails)));
          else resolve(message.result.result.value);
        };
        const timer = setTimeout(() => { complete(); reject(Error('DevTools timeout')); }, 5000);
        ws.addEventListener('message', listener);
        ws.send(JSON.stringify({ id: request, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
      });
    },
  };
}

await writeFile(packageFile, JSON.stringify(config));
build('0.6.7', 'qa-old');
build('0.6.8', 'qa-new');
const requests = [];
const feed = createServer(async (request, response) => {
  const path = basename(new URL(request.url, origin).pathname);
  requests.push(path);
  if (!['latest.yml', 'AI-Tee-Setup-0.6.8-win-x64.exe', 'AI-Tee-Setup-0.6.8-win-x64.exe.blockmap'].includes(path)) {
    response.writeHead(404).end();
    return;
  }
  const file = join('qa-new', path);
  const { size } = await stat(file);
  response.writeHead(200, { 'content-length': size });
  if (request.method === 'HEAD') response.end();
  else createReadStream(file).pipe(response);
});
await new Promise(resolve => feed.listen(18454, '127.0.0.1', resolve));
let tab, launched;
try {
  const installer = spawnSync(resolve('qa-old/AI-Tee-Setup-0.6.7-win-x64.exe'), ['/S'], { stdio: 'inherit', timeout: 90000 });
  assert.equal(installer.status, 0);
  const executable = join(installDir, 'AI Tee.exe');
  await stat(executable);
  launched = spawn(executable, { stdio: 'ignore' });
  tab = await attach();
  await until('0.6.7 ready', async () => (await tab.evaluate('window.tee?.version()')) === '0.6.7');
  await until('renderer ready', async () => (await tab.evaluate("document.querySelector('#updates')?.textContent")) === 'Check for updates');
  await tab.evaluate("document.querySelector('#language').value='ru'; document.querySelector('#language').dispatchEvent(new Event('change'));");
  await until('Russian selected', async () => (await tab.evaluate('document.documentElement.lang')) === 'ru');
  await tab.evaluate("document.querySelector('#updates').click()");
  await until('0.6.8 offered', async () => (await tab.evaluate("document.querySelector('#updates').textContent")).includes('0.6.8'));
  assert.ok(!requests.includes('AI-Tee-Setup-0.6.8-win-x64.exe'), 'installer must not download before confirmation');
  const exited = new Promise(resolve => launched.once('exit', resolve));
  await tab.evaluate("document.querySelector('#updates').click()");
  await Promise.race([exited, delay(120000).then(() => { throw Error('old process did not exit'); })]);
  tab.ws.close();
  console.log('Installer requests:', requests);
  tab = await attach();
  await until('0.6.8 restarted', async () => (await tab.evaluate('window.tee?.version()')) === '0.6.8');
  assert.equal(await tab.evaluate('document.documentElement.lang'), 'ru');
  assert.ok(requests.includes('latest.yml'));
  assert.ok(requests.includes('AI-Tee-Setup-0.6.8-win-x64.exe'));
  console.log('PASS: installed 0.6.7, required confirmation, upgraded and relaunched 0.6.8, retained Russian.');
} finally {
  tab?.ws.close();
  launched?.kill();
  feed.close();
}
process.exit(0);
