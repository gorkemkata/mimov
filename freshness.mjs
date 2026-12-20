import {statSync,existsSync} from 'node:fs';

import {pathToFileURL} from 'node:url';

// IMDb's relative timestamps have limited precision. Never treat a page
// visit, a skipped check, or a failed export as a successful sync.
export function decide(local,remote,now=Date.now()){
  if(!local)return 'export';
  const label=String(remote.updated).trim().toLowerCase().replace(/^updated\s+/,'');
  const match=label.match(/^(\d+)\s*(min|minute|minutes|m|hr|hrs|hour|hours|h|day|days|d|week|weeks|w)\s+ago$/);
  if(match){
    const unit={m:60000,h:3600000,d:86400000,w:604800000}[match[2][0]];
    const age=Number(match[1])*unit;
    const elapsed=now-local.time;
    if(elapsed<0)return 'unknown';
    return age<elapsed?'export':'skip';
  }
  if(label==='just now')return 'export';
  return 'unknown';
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [name,updated]=process.argv.slice(2);
  if(!['ratings','watchlist'].includes(name))throw Error('Expected ratings or watchlist');
  const file=new URL('./data/'+name+'.csv',import.meta.url);
  const local=existsSync(file)?{
    time:statSync(file).mtimeMs
  }:null;
  console.log(JSON.stringify({name,lastImport:local&&new Date(local.time).toISOString(),
    decision:decide(local,{updated})}));
}
