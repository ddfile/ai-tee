const self=/^(?:me|myself|я|меня|себя|ich|mich|我|自己)$/iu;
function literal(value) {
  const pairs={'"':'"','«':'»','“':'”','「':'」'};
  const close=pairs[value[0]];
  if(!close)return value;
  if(value.at(-1)!==close||value.length<3)throw Error('skin_syntax');
  return value.slice(1,-1);
}
export function readSkinArguments(args,{colors=false}={}) {
  if(typeof args!=='string'||args.length>220||/[\p{Cc}\p{Cf}]/u.test(args))throw Error('skin_syntax');
  const raw=args.trim();
  if(colors)return {mode:'colors',query:self.test(raw)?'':literal(raw)};
  if(!raw||self.test(raw))return {mode:'appearance',query:''};
  if(/^["«“「]/u.test(raw))return {mode:'auto',query:literal(raw),literal:true};
  const cues=[
    ['colors',/^(?:colou?rs?|цвета?|farben|颜色)(?:\s+(.*))?$/iu],
    ['appearance',/^(?:player|of|у|игрок|spieler|玩家)\s+(.+)$/iu],
    ['author',/^(?:by|from|author|от(?: автора)?|von|作者)\s+(.+)$/iu],
    ['name',/^(?:name|название|名称)\s+(.+)$/iu],
    ['search',/^(?:find|search|найди|найти|поиск|suche|suchen|寻找|搜索)\s+(.+)$/iu],
  ];
  for(const [mode,pattern] of cues) {
    const match=pattern.exec(raw);
    if(match) {
      let query=(match[1]||'').trim();
      if(mode==='colors')query=query.replace(/^(?:of|у|von|玩家)\s+/iu,'');
      const quoted=/^["«“「]/u.test(query);
      query=literal(query);
      if(!quoted&&['appearance','colors'].includes(mode)&&self.test(query))query='';
      return {mode,query};
    }
  }
  return {mode:'auto',query:raw};
}
export function safeSkinCommandLink(value) {
  try {
    const u=new URL(value);
    return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
      ['ddnet.org','skins.ddnet.org','ddfile.tw','teedata.net','skins.tee.world'].includes(u.hostname)?u.href:'';
  }catch{return '';}
}
