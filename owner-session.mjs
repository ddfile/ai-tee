export function trackOwner(nickname, findPlayers, now = Date.now) {
  let ownerId;
  let lastSeen = now();
  return () => {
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
}

export function ownerLeftInChat(event, nickname) {
  return Boolean(nickname) && event.client_id === -1 &&
    (event.message === "'" + nickname + "' has left the game" ||
      event.message.startsWith("'" + nickname + "' has left the game ("));
}
