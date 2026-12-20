import {readFileSync,writeFileSync,renameSync} from 'node:fs';
const file = name=>new URL('./data/'+name,import.meta.url);
export function readLocal(name,fallback) {
  try {return JSON.parse(readFileSync(file(name),'utf8'));}
  catch(e) {if(e.code==='ENOENT')return fallback; throw Error('Yerel veri okunamadı: '+name);}
}
export function save(name,data) {
  writeFileSync(file(name+'.tmp'),JSON.stringify(data),{mode:0o600});
  renameSync(file(name+'.tmp'),file(name));
}
export function localLists(_,q) {
  const lists=readLocal('lists.json',[]);
  if(!q.name)return lists.map(l=>({name:l.name,count:l.films.length}));
  let list=lists.find(l=>l.name===q.name);
  if(q.films) {
    if(!list){list={name:q.name,films:[]};lists.push(list);}
    for(const f of q.films)if(!list.films.some(x=>x.id===f.id))list.films.push(f);
    save('lists.json',lists);
  }
  if(!list)throw Error('Bu isimde yerel liste yok.');
  return {name:list.name,total:list.films.length,films:list.films.slice(q.offset??0,(q.offset??0)+50)};
}
async function api(path,params={}) {
  let token=process.env.TMDB_READ_TOKEN?.trim();
  if(!token)try{token=readFileSync(file('tmdb.token'),'utf8').trim();}catch{}
  if(!token)throw Error('TMDB API Read Access Token eksik. data/tmdb.token dosyasına kaydet.');
  try {
    const r=await fetch('https://api.themoviedb.org/3/'+path+'?'+new URLSearchParams(params),{
      headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000),redirect:'error'});
    if(!r.ok)throw Error('TMDB HTTP '+r.status);
    return await r.json();
  }catch(e){throw Error(e.message.startsWith('TMDB HTTP')?e.message:'TMDB bağlantısı kurulamadı.');}
}
export async function findMovie(_,q) {
  const data=await api('search/movie',{query:q.title,language:'tr-TR',...(q.year?{primary_release_year:q.year}:{})});
  return data.results.slice(0,8).map(f=>({tmdbId:f.id,title:f.title,original:f.original_title,date:f.release_date}));
}
async function resolveId(id){
  const data=await api('find/'+id,{external_source:'imdb_id'});
  return data.movie_results[0]?.id;
}
export async function enrich(ratings) {
  if(!ratings)throw Error('ratings.csv gerekli.');
  const cache=readLocal('cast.json',{});
  let added=0;
  for(const f of ratings.values()){
    if(f.type!=='Movie'||cache[f.id])continue;
    const id=await resolveId(f.id);
    const credits=id?await api('movie/'+id+'/credits'):null;
    cache[f.id]=credits?.cast.slice(0,10).map(p=>({id:p.id,name:p.name}))??[];
    save('cast.json',cache);
    if(++added%25===0)console.log('İşlenen film:',added);
    await new Promise(r=>setTimeout(r,350));
  }
  console.log('Yeni işlenen film:',added);
}
export function actors(ratings) {
  const groups=new Map();
  let covered=0,total=0;
  for(const f of ratings?.values()??[]){
    if(f.type!=='Movie')continue;
    total++;
    if(f.cast.length)covered++;
    for(const p of f.cast){
      const g=groups.get(p.id)??{name:p.name,count:0,sum:0};
      g.count++;g.sum+=f.rating;groups.set(p.id,g);
    }
  }
  return {covered,total,actors:[...groups.values()].filter(g=>g.count>=2)
    .map(({name,count,sum})=>({name,count,average:+(sum/count).toFixed(2)}))
    .sort((a,b)=>b.average-a.average||b.count-a.count).slice(0,20)};
}
export async function context(db,q){
  const id=q.tmdbId??await resolveId(q.imdbId);
  if(!id)throw Error('TMDB film eşleşmesi yok.');
  const f=await api('movie/'+id,{append_to_response:'credits',language:'tr-TR'});
  const reviews=await api('movie/'+id+'/reviews',{language:q.language??'en-US',page:q.page??1});
  const history=[...(db.ratings?.values()??[])].filter(x=>x.id!==f.imdb_id&&x.type==='Movie');
  function evidence(person,role){
    const matches=history.filter(x=>role==='cast'?x.cast.some(a=>a.id===person.id):x.directors.includes(person.name));
    return {name:person.name,count:matches.length,average:matches.length?
      +(matches.reduce((a,b)=>a+b.rating,0)/matches.length).toFixed(2):null,
      examples:matches.slice(0,3).map(x=>[x.title,x.rating])};
  }
  return {source:'TMDB',title:f.title,year:f.release_date?.slice(0,4),imdbId:f.imdb_id,
    rating:db.ratings?.get(f.imdb_id)?.rating??null,minutes:f.runtime,genres:f.genres.map(g=>g.name),
    directors:f.credits.crew.filter(p=>p.job==='Director').map(p=>evidence(p,'director')),
    cast:f.credits.cast.slice(0,8).map(p=>evidence(p,'cast')),coverage:actors(db.ratings).covered,
    reviewTotal:reviews.total_results,reviews:reviews.results.slice(0,10).map(r=>({
      url:r.url,rating:r.author_details?.rating,excerpt:r.content.slice(0,1200)}))};
}
