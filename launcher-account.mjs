import {randomBytes,createHash} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';

const accountEndpoint='https://ddfile.tw/api/ai-tee/account';
const browserEndpoint='https://ddfile.tw/launcher-connect';
export function createLauncherAccount({path,cipher,openBrowser,notify=()=>{},fetcher=fetch,pollMs=3000}) {
  let proof='',account=null,code='',generation=0,state='signed_out',challenge='';
  const emit=(next,error='')=>{state=next;notify({state,account,challenge,error});};
  const clear=()=>{proof='';account=null;code='';try{unlinkSync(path);}catch{}};
  const read=()=>{
    try {
      const raw=readFileSync(path,'utf8');if(raw.length>10000)return;
      const data=JSON.parse(raw);
      if(data.version!==1||typeof data.encrypted!=='string'||!cipher.isEncryptionAvailable())return;
      const value=cipher.decryptString(Buffer.from(data.encrypted,'base64'));
      if(/^[a-f0-9]{64}$/u.test(value))proof=value;
    }catch{}
  };
  const persist=()=>{
    if(!cipher.isEncryptionAvailable())throw Error('secure_storage_unavailable');
    writeFileSync(path+'.tmp',JSON.stringify({version:1,encrypted:cipher.encryptString(proof).toString('base64')}),{mode:0o600});
    renameSync(path+'.tmp',path);
  };
  const request=async action=>{
    const currentProof=proof,currentGeneration=generation;
    const r=await fetcher(accountEndpoint,{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({action,proof:currentProof}),signal:AbortSignal.timeout(12000)});
    if(currentProof!==proof||currentGeneration!==generation)return null;
    if(r.status===202)return null;
    if(r.status===401){clear();emit('signed_out');return null;}
    if(!r.ok)throw Error('account_unavailable');
    const text=await r.text();if(text.length>10000)throw Error('account_unavailable');
    const data=JSON.parse(text);
    if(currentProof!==proof||currentGeneration!==generation)return null;
    if(action==='logout')return data;
    const a=data.account;
    if(!/^\d{8,32}$/u.test(a?.id||'')||typeof a.name!=='string'||a.name.length>100||typeof a.verified!=='boolean'||typeof a.staff!=='boolean'||typeof a.aiChat!=='boolean'||typeof data.code!=='string'||data.code.length>700)throw Error('account_unavailable');
    account={id:a.id,name:a.name,verified:a.verified,staff:a.staff,aiChat:a.aiChat,dailyLimit:a.dailyLimit};code=data.code;
    return data;
  };
  read();
  return {
    snapshot:()=>({state,account,challenge}),
    async refresh(){
      if(!proof){emit('signed_out');return null;}
      try{const result=await request('status');if(result)emit('signed_in');return account;}
      catch(e){emit('error',e.message);throw e;}
    },
    async signIn(lang='en'){
      if(state==='pending')return;
      if(!cipher.isEncryptionAvailable()){emit('error','secure_storage_unavailable');throw Error('secure_storage_unavailable');}
      const attempt=++generation;
      proof=randomBytes(32).toString('hex');account=null;code='';
      const nonce=createHash('sha256').update(proof).digest('hex');challenge=nonce.slice(0,8);
      emit('pending');
      try{
        const url=new URL(browserEndpoint);url.searchParams.set('request',nonce);url.searchParams.set('lang',['en','ru','de','zh'].includes(lang)?lang:'en');
        await openBrowser(url.href);
        const until=Date.now()+300000;
        while(attempt===generation&&Date.now()<until){
          await wait(pollMs);if(attempt!==generation)return;
          const data=await request('poll');if(attempt!==generation)return;
          if(data){persist();challenge='';emit('signed_in');return account;}
        }
        if(attempt===generation){proof='';challenge='';emit('signed_out','login_timeout');}
      }catch(e){if(attempt===generation){proof='';challenge='';emit('error',e.message);}throw e;}
    },
    async credential(){await this.refresh();if(!account?.verified||!code)throw Error('verification_required');return code;},
    async signOut(){
      ++generation;
      if(proof&&account)await request('logout');
      clear();challenge='';emit('signed_out');
    },
    cancel(){++generation;},
  };
}
