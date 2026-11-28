import { lookup } from 'node:dns/promises';
import { Writable } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import { Client } from 'teeworlds';

const identity = {
  name: 'AI Tee', clan: 'ddfile.tw', skin: 'file', country: -1,
  use_custom_color: 0, color_body: 0, color_feet: 0,
};
const answer = 'AI Tee chat test is working.';
let hideInput = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (hideInput) return done();
    process.stdout.write(chunk, encoding, done);
  },
});

async function main() {
  if (!process.stdin.isTTY) throw new Error('Open this prototype in an interactive terminal.');
  const input = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  let client;
  let ready = false;
  let stopping = false;
  let lastReply = 0;
  let connectionTimer;
  const closed = new Promise(resolve => input.once('close', resolve));
  input.on('close', async () => {
    stopping = true;
    clearTimeout(connectionTimer);
    if (client) await client.Disconnect().catch(() => {});
  });
  input.on('SIGINT', () => input.close());

  try {
    const address = (await input.question('DDNet server (host:port): ')).trim();
    const match = /^(?:ddnet:\/\/)?([a-z0-9.-]+)(?::([0-9]{1,5}))?$/i.exec(address);
    const port = Number(match?.[2] ?? 8303);
    if (!match || port < 1 || port > 65535) throw new Error('Enter an IPv4 address or hostname and a valid port.');

    process.stdout.write('Server password (Enter if none): ');
    hideInput = true;
    let password;
    try {
      password = await input.question('');
    } finally {
      hideInput = false;
      process.stdout.write('\n');
    }
    if (stopping) return;

    const { address: ip } = await lookup(match[1], { family: 4 });
    if (stopping) return;
    client = new Client(ip, port, identity.name, { identity, password });
    client.on('connected', () => {
      if (stopping) return;
      clearTimeout(connectionTimer);
      ready = true;
      client.game.SetTeam(-1);
      console.log('Connected. Requested spectator mode. Press Enter or Ctrl+C to disconnect.');
    });
    client.on('message', ({ team, client_id, message, author }) => {
      if (!ready || stopping || team !== 0 || client_id < 0) return;
      if (author?.PlayerInfo?.local || !/^AI Tee:\s*\S/i.test(message)) return;
      const name = author?.ClientInfo?.name?.replace(/[\u0000-\u001f\u007f]/g, '').trim();
      if (!name || Date.now() - lastReply < 3000) return;
      lastReply = Date.now();
      client.game.Say(`${name}: ${answer}`);
    });
    client.on('disconnect', reason => {
      if (stopping) return;
      console.log(ready ? 'Server disconnected AI Tee.' :
        reason?.toLowerCase().includes('password') ? 'The server rejected the password.' :
          'Connection refused or timed out.');
      input.close();
    });
    connectionTimer = setTimeout(() => {
      console.error('Connection timed out.');
      input.close();
    }, 20000);
    input.once('line', () => input.close());
    await client.connect();
    await closed;
  } catch (error) {
    if (stopping) return;
    input.close();
    if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') {
      throw new Error('Could not resolve the server hostname.');
    }
    throw error;
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
