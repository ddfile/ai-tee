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

export function ownerLeftInChat(event, nickname) {
  return Boolean(nickname) && event.client_id === -1 &&
    (event.message === "'" + nickname + "' has left the game" ||
      event.message.startsWith("'" + nickname + "' has left the game ("));
}
