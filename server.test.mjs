import {execFileSync} from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

test('IMDb MCP offline', async t=>{
  const dir=mkdtempSync(resolve('fixture-'));
  const client=new Client({name:'offline',version:'1'});
  t.after(async()=>{await client.close();rmSync(dir,{recursive:true,force:true});});
  mkdirSync(dir+'/data');
  for(const file of ['server','account','taste','refresh','memory'])copyFileSync(file+'.mjs',dir+'/'+file+'.mjs');
  copyFileSync('cinema.mjs',dir+'/cinema.mjs');
  writeFileSync(dir+'/mock.mjs',`
    process.env.TMDB_READ_TOKEN='fixture';
    globalThis.fetch=async (url,options)=>({ok:true,json:async()=>url.includes('/account?')?{id:4}:
      options.method==='POST'?{success:true,path:new URL(url).pathname,body:JSON.parse(options.body)}:
      url.includes('/reviews')?
      {total_results:1,results:[{content:'Sample'}]}:
      {title:'Test',imdb_id:'tt7',genres:[],credits:{crew:[],cast:[{id:1,name:'G'}]}}});
  `);
  await client.connect(new StdioClientTransport({command:process.execPath,args:['--import','./mock.mjs','server.mjs'],cwd:dir}));
  assert.equal((await client.listTools()).tools.length,18);
  const call=(name,args={})=>client.callTool({name,arguments:args});
  const result=async(name,args)=>JSON.parse((await call(name,args)).content[0].text);
  assert.ok((await call('taste_profile')).isError);
  const header='\ufeffConst,Title,Runtime (mins),Genres,Directors,Title Type';
  writeFileSync(dir+'/data/watchlist.csv',header+'\ntt1,A,80,Drama,D,Movie\ntt2,"B, Ç",90,Drama,E,Movie\ntt3,C,123,Drama,F,Movie');
  const query={list:'watchlist',maxMinutes:100,unratedOnly:true};
  assert.ok((await call('search_library',query)).isError);
  writeFileSync(dir+'/data/ratings.csv',header+',Your Rating\ntt1,A,80,"Drama, Comedy",D,Movie,9\ntt4,Z,86,Drama,E,Movie,7');
  const picks=await result('recommend_watchlist',{maxMinutes:100});
  assert.deepEqual(picks.picks.map(f=>f.id),['tt2']);
  const remember=events=>result('remember_screen_discussion',{events});
  const recall=terms=>result('recall_screen_history',{terms});
  const question={subject:'B, Ç',kind:'movie',type:'question',note:'Karakter kimdi?',related:['Örnek Karakter']};
  assert.equal((await remember([question])).previous.total,0);
  assert.equal((await remember([question])).saved.length,0);
  assert.equal((await recall(['ornek karakter'])).current.length,0);
  assert.equal((await result('recommend_watchlist',{maxMinutes:100})).candidates,1);
  const seen=await remember([{...question,type:'watched',note:'İzledim.'}]);
  assert.equal(seen.previous.total,1);
  assert.equal((await result('recommend_watchlist',{maxMinutes:100})).candidates,0);
  assert.equal((await recall(['E'])).history.some(e=>e.type==='watched'),true);
  assert.equal((await result('forget_screen_notes',{ids:[seen.saved[0].id]})).removed,1);
  assert.equal((await result('recommend_watchlist',{maxMinutes:100})).candidates,1);
  const series={subject:'Test Series',kind:'series',type:'watching',note:'2. sezondayım'};
  await remember([series,{kind:'person',subject:'A Director',type:'liked',note:'Görsel dilini seviyorum.'}]);
  await remember([{...series,type:'paused',note:'Ara verdim.'}]);
  assert.equal((await recall(['TestSeries'])).current[0].type,'paused');
  assert.equal((await recall(['Test Series'])).total,2);
  assert.equal((await result('taste_profile')).conversationMemory.current.length,2);
  assert.ok((await call('remember_screen_discussion',{events:[{...series,kind:'person'}]})).isError);
  const mark={media:'movie',tmdbId:9,field:'favorite',enabled:true};
  assert.ok((await call('tmdb_mark',mark)).isError);
  writeFileSync(dir+'/data/session.json',JSON.stringify({session_id:'dummy'}));
  const marked=await result('tmdb_mark',mark);
  assert.equal(marked.path,'/3/account/4/favorite');
  assert.equal(marked.body.favorite,true);
  assert.ok((await call('tmdb_rate',{media:'movie',tmdbId:2,value:12})).isError);
  assert.equal((await result('tmdb_rate',{media:'tv',tmdbId:2,value:8.5})).body.value,8.5);
  assert.ok((await call('tmdb_create_list',{name:'x'})).isError);
  assert.equal((await result('tmdb_create_list',{name:'x',approvePublic:true})).path,'/3/list');
  assert.equal((await result('tmdb_add_movie',{listId:2,tmdbId:3})).body.media_id,3);
  const q={name:'Test',films:[{id:'tt1',title:'A'}]};
  await result('add_to_list',q);
  assert.equal((await result('add_to_list',q)).total,1);
  assert.equal((await result('local_lists',{}))[0].count,1);
  for(const source of ['IMDb','Letterboxd'])await result('save_review',{imdbId:'tt7',source,excerpt:'test'});
  assert.equal((await result('selected_reviews',{imdbId:'tt7'})).total,2);
  writeFileSync(dir+'/data/cast.json',JSON.stringify({tt1:[{id:1,name:'G'}],tt4:[{id:1,name:'G'}]}));
  const movie=await result('movie_context',{tmdbId:5});
  assert.equal(movie.cast[0].average,8);
  assert.equal(movie.reviews[0].excerpt,'Sample');
  const s=await result('taste_profile');
  assert.equal(s.average,8);
  assert.equal(s.genres[0].count,2);
  const r=await result('search_library',query);
  assert.equal(r.total,1);
  assert.equal(r.items[0].title,'B, Ç');
  assert.equal((await result('search_library',{list:'ratings',minRating:8,director:'d'})).items[0].inWatchlist,true);
  assert.ok((await call('search_library',{list:'ratings',limit:500})).isError);
  const refresh=()=>execFileSync(process.execPath,['server.mjs','--refresh',dir],{cwd:dir,stdio:'pipe'});
  const file=dir+'/ratings (1).csv';
  writeFileSync(file,header+',Your Rating\ntt7,Z,80,Drama,D,Movie,9');
  const {utimesSync}=await import('node:fs');
  const later=new Date(Date.now()+3000);
  utimesSync(file,later,later);
  assert.throws(refresh);
  writeFileSync(file,header+',Your Rating\ntt1,A,80,Drama,D,Movie,9\ntt4,Z,86,Drama,E,Movie,9');
  utimesSync(file,later,later);
  refresh();
  assert.equal((await result('taste_profile')).average,9);
});

test('chronological validation with no future ratings in training',async()=>{
  const {validate,recommend}=await import('./taste.mjs');
  const ratings=new Map();
  for(let i=1;i<=10;i++){
    const id='tt'+i;
    ratings.set(id,{id,type:'Movie',rating:i<=8?6:10,date:'2025-01-'+String(i).padStart(2,'0'),
      genres:['Drama'],cast:[],crew:[],directors:['D']});
  }
  const db={ratings,watchlist:new Map(ratings)};
  assert.deepEqual(validate(db),{trained:8,heldOut:2,cutoff:'2025-01-09',mae:4,meanOnlyMAE:4});
  assert.equal(recommend(db).candidates,0);
});

test('daily check compares each list with its own last import',async()=>{
  const {decide}=await import('./freshness.mjs');
  const h=3600000, now=1000*h;
  const run=(hours,updated)=>decide({time:now-hours*h},{updated},now);
  assert.equal(run(1,'Updated 2d ago'),'skip');
  assert.equal(run(30,'Updated 2 days ago'),'skip');
  assert.equal(run(24,'Updated 4h ago'),'export');
  assert.equal(run(24,'Updated 5d ago'),'skip');
  assert.equal(run(30,'Updated 1d ago'),'export');
  assert.equal(run(30,''),'unknown');
  assert.equal(run(72,'Updated 1d ago'),'export');
});
