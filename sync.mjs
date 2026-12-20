import {readLocal,save,api} from './cinema.mjs';
import {setTimeout as wait} from 'node:timers/promises';

export async function sync({ratings,watchlist}){
  const cache=readLocal('credits.json',{});
  const queue=[...new Map([...(ratings??[]),...(watchlist??[])]).values()]
    .filter(f=>!cache[f.id]&&f.type!=='Video Game');
  let count=0, failed=0, stop=false;
  async function get(path,params){
    for(let i=0;;i++){
      await wait(340);
      try{return await api(path,params);}
      catch(e){
        if(/401|403/.test(e.message)){stop=true;throw e;}
        if(/404/.test(e.message)||i>=3)throw e;
        await wait(1500*2**i);
      }
    }
  }
  async function worker(){
    while(queue.length&&!stop){
      const f=queue.shift();
      try{
        const match=await get('find/'+f.id,{external_source:'imdb_id'});
        const ep=match.tv_episode_results?.[0];
        const show=match.tv_results?.[0];
        const movie=match.movie_results?.[0];
        const item=movie??show??ep;
        if(!item){failed++;continue;}
        const path=movie?'movie/'+movie.id:show?'tv/'+show.id:
          'tv/'+ep.show_id+'/season/'+ep.season_number+'/episode/'+ep.episode_number;
        const c=await get(path+'/credits');
        const pick=p=>({id:p.id,name:p.name});
        cache[f.id]={path,cast:c.cast.slice(0,10).map(pick),crew:c.crew.filter(p=>
          ['Director','Writer','Screenplay','Director of Photography','Original Music Composer'].includes(p.job))
          .map(p=>({...pick(p),job:p.job}))};
        if(++count%50===0){save('credits.json',cache);console.log({count,failed,left:queue.length});}
      }catch(e){failed++;if(stop)console.error(e.message);}
    }
  }
  await Promise.all(Array.from({length:5},worker));
  save('credits.json',cache);
  console.log({added:count,failed,remaining:queue.length});
  if(stop)process.exitCode=1;
}
