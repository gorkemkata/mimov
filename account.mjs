import {api,readLocal,save} from './cinema.mjs';
import {z} from 'zod';
import {execFileSync} from 'node:child_process';
import {unlinkSync} from 'node:fs';

export async function authorize(finish=false){
  if(!finish){
    const {request_token}=await api('authentication/token/new');
    if(!/^[a-zA-Z0-9_-]+$/.test(request_token??''))throw Error('Invalid request token');
    save('pending.json',{request_token});
    const url='https://www.themoviedb.org/authenticate/'+request_token;
    const [app,...args]=process.platform==='win32'?['rundll32.exe','url.dll,FileProtocolHandler']:
      [process.platform==='darwin'?'open':'xdg-open'];
    try{execFileSync(app,[...args,url],{stdio:'ignore'});}catch{throw Error('Could not open TMDB approval page');}
    console.log('Approve on TMDB, then run npm run tmdb:finish');
    return;
  }
  const token=readLocal('pending.json',null);
  if(!token)throw Error('Run npm run tmdb:login first');
  const {session_id}=await api('authentication/session/new',{},token);
  if(!session_id)throw Error('TMDB approval required');
  save('session.json',{session_id});
  unlinkSync(new URL('./data/pending.json',import.meta.url));
  await account();
  console.log('TMDB account verified');
}
async function account(){
  const auth=readLocal('session.json',null);
  if(!auth?.session_id)throw Error('Run npm run tmdb:login and npm run tmdb:finish');
  const {id}=await api('account',auth);
  if(!Number.isSafeInteger(id))throw Error('Invalid account');
  return {auth,id};
}
export function registerAccount(server){
  const num=z.number().int().positive();
  const media={media:z.enum(['movie','tv']),tmdbId:num};
  function tool(name,description,inputSchema,run,write=true){
    server.registerTool(name,{description,inputSchema,annotations:{readOnlyHint:!write,
      openWorldHint:true,destructiveHint:write,idempotentHint:!write}},async q=>{
      try{
        const {auth,id}=await account();
        const result=await run(q,(path,body)=>api(path,auth,body),id);
        if(result.success===false)throw Error('TMDB rejected change');
        return {content:[{type:'text',text:JSON.stringify(result)}]};
      }catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}
    });
  }
  tool('tmdb_states','Read user rating, favorite and watchlist status.',media,
    (q,call)=>call(q.media+'/'+q.tmdbId+'/account_states'),false);
  tool('tmdb_lists','Read TMDB lists and IDs.',{page:num.default(1)},async(q,call,id)=>{
    const r=await call('account/'+id+'/lists?page='+q.page);
    return {pages:r.total_pages,lists:r.results.map(({id,name,item_count})=>({id,name,item_count}))};
  },false);
  tool('tmdb_rate','Set or replace a TMDB rating only on explicit user request.',
    {...media,value:z.number().min(0.5).max(10).multipleOf(0.5)},
    (q,call)=>call(q.media+'/'+q.tmdbId+'/rating',{value:q.value}));
  tool('tmdb_mark','Change TMDB favorite or watchlist only on explicit request.',
    {...media,field:z.enum(['favorite','watchlist']),enabled:z.boolean()},
    (q,call,id)=>call('account/'+id+'/'+q.field,{media_id:q.tmdbId,media_type:q.media,[q.field]:q.enabled}));
  tool('tmdb_create_list','Create a potentially PUBLIC TMDB movie list. Get explicit approval for public visibility.',
    {name:z.string().trim().min(1).max(100),approvePublic:z.literal(true)},
    (q,call)=>call('list',{name:q.name,description:'',language:'en'}));
  tool('tmdb_add_movie','Add a movie to a TMDB list only when requested. List may be public.',
    {listId:num,tmdbId:num},(q,call)=>call('list/'+q.listId+'/add_item',{media_id:q.tmdbId}));
}
