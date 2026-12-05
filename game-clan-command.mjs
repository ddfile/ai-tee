export function readClanArguments(args) {
  if(typeof args!=='string'||args.length>220||/[\p{Cc}\p{Cf}]/u.test(args))throw Error('clan_syntax');
  const raw=args.trim(),mode=/^(online|members|maps|where|servers|activity)(?:\s+(.+))?$/iu.exec(raw);
  let query=mode?.[2]||raw;
  if(mode&&!mode[2])query='';
  const pair=({'"':'"','«':'»','“':'”','「':'」'})[query[0]];
  if(pair) {if(query.at(-1)!==pair||query.length<3)throw Error('clan_syntax');query=query.slice(1,-1);}
  else if(/^(?:me|myself|я|ich|我)$/iu.test(query))query='';
  return {mode:mode?({where:'maps',members:'online'})[mode[1].toLowerCase()]||mode[1].toLowerCase():'player',query};
}
