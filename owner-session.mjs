export function trackOwner(nickname, findPlayers, now = Date.now) {
  let ownerId;
  let lastSeen = now();
  const status = () => {
    const owner = findPlayers().find(player =>
      player.name === nickname && !player.local &&
      (ownerId === undefined || player.id === ownerId));
    if (owner) {
      ownerId = owner.id;
      lastSeen = now();
      return 'present';
    }
    return now() - lastSeen >= 15000 ? 'left' : 'waiting';
  };
  status.isOwner = id => ownerId !== undefined && id === ownerId;
  return status;
}

export function ownerDndNotice(message, owner) {
  if (!owner) return '';
  const addressed = message.trimStart().replace(/^@/u, '');
  if (!addressed.startsWith(owner)) return '';
  const rest = addressed.slice(owner.length);
  if (!/^[\s,:]\s*\S/u.test(rest)) return '';
  return /\p{Script=Cyrillic}/u.test(rest)
    ? owner + ' в режиме «Не беспокоить» и может не увидеть сообщение.'
    : owner + ' has Do Not Disturb on and may miss your message.';
}

export function createGameDnd(now = Date.now) {
  const entries = new Map();
  const cooldown = new Map();
  return {
    get size() { return entries.size; },
    prune(players, memberNicks) {
      for (const [id, entry] of entries) {
        if (players.get(id) !== entry.name || (!entry.owner && !memberNicks.has(entry.name))) entries.delete(id);
      }
    },
    clear() { entries.clear(); cooldown.clear(); },
    command(id, name, owner, action, minutes) {
      const saved = entries.get(id);
      const entry = saved?.name === name ? saved : undefined;
      if (action === 'on') {
        entries.set(id, { name, owner, until: minutes ? now() + minutes * 60000 : Infinity, mentions: new Map() });
        return 'AI Tee DND on' + (minutes ? ' for ' + minutes + 'm' : '') + '. In DDNet: /dnd 1.';
      }
      if (action === 'off' && entry) entry.until = 0;
      if (action === 'summary') {
        const names = [...(entry?.mentions || [])].sort((a,b) => b[1]-a[1]);
        return names.length ? 'DND mentions: ' + names.slice(0,4).map(([sender,count]) => sender + ' (' + count + ')').join(', ')
          + (names.length > 4 ? ' +' + (names.length - 4) : '') : 'No DND mentions recorded.';
      }
      return entry?.until > now() ? 'AI Tee DND on' + (Number.isFinite(entry.until) ? ' (' + Math.ceil((entry.until-now())/60000) + 'm left)' : '') + '.' : 'AI Tee DND off.';
    },
    mention(message, sender, canReply) {
      const time = now();
      const targets = [...entries.values()].filter(entry => entry.name !== sender && entry.until > time)
        .sort((a,b) => b.name.length-a.name.length);
      const addressed = targets.map(entry => ({entry,notice:ownerDndNotice(message,entry.name)})).filter(item => item.notice);
      if (!addressed.length || addressed[0].entry.name === addressed[1]?.entry.name) return '';
      const {entry,notice} = addressed[0];
      if (entry.mentions.has(sender) || entry.mentions.size < 64) entry.mentions.set(sender,(entry.mentions.get(sender) || 0)+1);
      if (!canReply || time < (cooldown.get(sender) ?? -Infinity) + 60000) return '';
      for (const [name, at] of cooldown) if (time-at >= 60000) cooldown.delete(name);
      if (cooldown.size >= 256) return '';
      cooldown.set(sender,time);
      return notice;
    },
  };
}

export function ownerLeftInChat(event, nickname) {
  return Boolean(nickname) && event.client_id === -1 &&
    (event.message === "'" + nickname + "' has left the game" ||
      event.message.startsWith("'" + nickname + "' has left the game ("));
}

export function gameJoinName(event) {
  if (event.client_id !== -1 || event.team !== 0) return '';
  return /^(?:\*\*\* )?'([^\u0000-\u001f\u007f]+)' entered and joined the game$/u.exec(event.message)?.[1] || '';
}

export function createGameGreetings(now = Date.now, greeted = new Map(), save = () => {}) {
  const greetedToday = name => now() - (greeted.get(name) ?? -Infinity) < 86400000;
  let lastGreeting = -Infinity;
  const hello = /^(?:привет(?:ик)?|здравствуй(?:те)?|здарова|hi|hey|hello|yo|hallo|你好)[.!！👋\s]*$/iu;
  return {
    join(event, memberNicks) {
      const name = gameJoinName(event);
      if (!name || name.startsWith('/') || name === 'AI Tee' || /^nameless tee(?: \(\d+\))?$/iu.test(name) || !memberNicks.has(name) || greetedToday(name)) return '';
      return now() - lastGreeting < 60000 ? '' : name;
    },
    greet(name) {
      const time = now();
      if (greetedToday(name) || time - lastGreeting < 60000) return '';
      for (const [nick, at] of greeted) if (time - at >= 86400000) greeted.delete(nick);
      greeted.set(name, time);
      save(greeted);
      lastGreeting = time;
      return `${name}: o/`;
    },
    address(message, name) {
      if (!greetedToday(name)) return message;
      const directFollowup = /^AI Tee:\s*(?:привет(?:ик)?|здравствуй(?:те)?|hi|hey|hello|yo|hallo|你好)[,.!，！]+\s*(\S.*)$/iu.exec(message);
      if (directFollowup) return 'AI Tee: ' + directFollowup[1];
      const salutation = /^(привет(?:ик)?|здравствуй(?:те)?|здарова|hi|hey|hello|yo|hallo|你好)[,，\s]+AI Tee(?=$|[,.!:，！：\s])[,.!:，！：\s]*(.*)$/iu.exec(message);
      if (salutation) return !salutation[2] || /^👋[.!]*$/u.test(salutation[2]) ? '' : 'AI Tee: ' + salutation[2];
      return message;
    },
  };
}
