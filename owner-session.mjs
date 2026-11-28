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
