import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const client=new Client({name:'verify',version:'1'});
await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./server.mjs',import.meta.url))]}));
try{
  const tools=(await client.listTools()).tools;
  async function read(name,args={}){
    assert.ok(tools.find(t=>t.name===name)?.annotations?.readOnlyHint);
    const r=await client.callTool({name,arguments:args});
    if(r.isError)throw Error(name+' failed: '+r.content[0].text);
    return JSON.parse(r.content[0].text);
  }
  const profile=await read('taste_profile');
  const picks=await read('recommend_watchlist',{limit:3});
  for(const f of picks.picks){
    assert.equal((await read('search_library',{list:'ratings',id:f.id})).total,0);
    assert.equal((await read('search_library',{list:'watchlist',id:f.id})).total,1);
  }
  console.log({tools:tools.length,ratings:profile.ratings,watchlist:profile.watchlist,
    cast:profile.actorStats.covered,candidates:picks.candidates});
  if(process.argv.includes('--live')){
    const states=await read('tmdb_states',{media:'movie',tmdbId:157336});
    assert.equal(typeof states.favorite,'boolean');
    const lists=await read('tmdb_lists');
    assert.ok(Array.isArray(lists.lists));
    console.log('Account states and lists verified');
    for(const f of picks.picks){
      const context=await read('movie_context',{imdbId:f.id});
      assert.equal(context.imdbId,f.id);
      console.log(f.title,f.estimated,context.reviews.length,'reviews',f.evidence[0]);
    }
  }
}finally{await client.close();}
