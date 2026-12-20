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
  copyFileSync('server.mjs',dir+'/server.mjs');
  copyFileSync('cinema.mjs',dir+'/cinema.mjs');
  writeFileSync(dir+'/mock.mjs',`
    process.env.TMDB_READ_TOKEN='fixture';
    globalThis.fetch=async url=>({ok:true,json:async()=>url.includes('/reviews')?
      {total_results:1,results:[{content:'Sample'}]}:
      {title:'Test',imdb_id:'tt7',genres:[],credits:{crew:[],cast:[{id:1,name:'G'}]}}});
  `);
  await client.connect(new StdioClientTransport({command:process.execPath,args:['--import','./mock.mjs','server.mjs'],cwd:dir}));
  assert.equal((await client.listTools()).tools.length,8);
  const call=(name,args={})=>client.callTool({name,arguments:args});
  const result=async(name,args)=>JSON.parse((await call(name,args)).content[0].text);
  assert.ok((await call('taste_profile')).isError);
  const header='\ufeffConst,Title,Runtime (mins),Genres,Directors,Title Type';
  writeFileSync(dir+'/data/watchlist.csv',header+'\ntt1,A,80,Drama,D,Movie\ntt2,"B, Ç",90,Drama,E,Movie\ntt3,C,123,Drama,F,Movie');
  const query={list:'watchlist',maxMinutes:100,unratedOnly:true};
  assert.ok((await call('search_library',query)).isError);
  writeFileSync(dir+'/data/ratings.csv',header+',Your Rating\ntt1,A,80,"Drama, Comedy",D,Movie,9\ntt4,Z,86,Drama,E,Movie,7');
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
});

