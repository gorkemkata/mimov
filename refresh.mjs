import {readFileSync,writeFileSync,renameSync,statSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {parse} from 'csv-parse/sync';

export function refresh(read,folder=join(homedir(),'Downloads')){
  const plans=[];
  for(const name of ['ratings','watchlist']){
    const dest=new URL('./data/'+name+'.csv',import.meta.url);
    const old=existsSync(dest)?statSync(dest).mtimeMs:0;
    const paths=readdirSync(folder,{withFileTypes:true}).filter(f=>f.isFile()&&
      /^(ratings|watchlist)( \(\d+\))?\.csv$/i.test(f.name)&&f.name.toLowerCase().startsWith(name))
      .map(f=>join(folder,f.name)).filter(p=>statSync(p).mtimeMs>old).sort((a,b)=>statSync(b).mtimeMs-statSync(a).mtimeMs);
    if(!paths.length)continue;
    const raw=readFileSync(paths[0]);
    const [header,...rows]=parse(raw,{bom:true,skip_empty_lines:true,trim:true});
    if(!header||!header.includes('Title Type')||!header.includes('Your Rating')||
       (name==='watchlist')!==header.includes('Position'))throw Error('Unexpected export format: '+name);
    const next=read(name,raw),prev=read(name);
    if(!next.size||rows.length!==next.size||prev&&[...prev.keys()].filter(id=>next.has(id)).length<prev.size*.8)
      throw Error('Empty, duplicate or substantially different export. Current data kept.');
    plans.push({name,dest,raw,count:next.size});
  }
  for(const {dest,name,raw,count} of plans){
    if(existsSync(dest))writeFileSync(new URL(name+'.previous.csv',dest),readFileSync(dest));
    const tmp=new URL(name+'.incoming',dest);
    writeFileSync(tmp,raw);
    renameSync(tmp,dest);
    console.log(name,count);
  }
  if(!plans.length)console.log('No newer IMDb exports found.');
}
