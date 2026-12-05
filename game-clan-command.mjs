import {commandWord,isSelfWord} from './game-command-locales.mjs';
export function readClanArguments(args) {
  if(typeof args!=='string'||args.length>220||/[\p{Cc}\p{Cf}]/u.test(args))throw Error('clan_syntax');
  const raw=args.trim(),match=/^(\S+)(?:\s+(.+))?$/u.exec(raw);
  const mode=match&&commandWord('clan',match[1]);
  let query=mode?match[2]||'':raw;
  const pair=({'"':'"','«':'»','“':'”','「':'」'})[query[0]];
  if(pair) {if(query.at(-1)!==pair||query.length<3)throw Error('clan_syntax');query=query.slice(1,-1);}
  else if(isSelfWord(query))query='';
  return {mode:mode||'player',query};
}
