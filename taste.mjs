const avg=xs=>xs.reduce((s,x)=>s+x,0)/xs.length;
const round=x=>Number(x.toFixed(2));
function features(f){
  return {
    director:f.directors,
    actor:f.cast.slice(0,8).map(p=>p.name),
    writer:[...new Set(f.crew.filter(p=>['Screenplay','Writer'].includes(p.job)).map(p=>p.name))],
    genre:f.genres
  };
}
export function train(rows){
  if(!rows.length)throw Error('Movie ratings required');
  const mean=avg(rows.map(f=>f.rating));
  const groups=new Map();
  for(const f of rows){
    for(const [role,names] of Object.entries(features(f)))for(const name of new Set(names)){
      const key=role+':'+name;
      if(!groups.has(key))groups.set(key,{role,name,sum:0,count:0});
      const g=groups.get(key);
      g.count++;g.sum+=f.rating;
    }
  }
  const stats=[...groups.values()];
  for(const g of stats){
    g.average=round(g.sum/g.count);
    g.lift=(g.sum-g.count*mean)/(g.count+5);
  }
  function score(f){
    const evidence=[];
    let predicted=mean;
    for(const [role,names] of Object.entries(features(f))){
      const found=names.map(n=>groups.get(role+':'+n)).filter(Boolean);
      if(found.length){
        predicted+=avg(found.map(g=>g.lift))*({director:.55,actor:.45,genre:.75,writer:.25}[role]);
        evidence.push(...found);
      }
    }
    return {id:f.id,title:f.title,year:f.year,minutes:f.minutes,estimated:round(Math.min(10,Math.max(1,predicted))),
      evidence:evidence.sort((a,b)=>Math.abs(b.lift)-Math.abs(a.lift)).slice(0,4)
        .map(({role,name,count,average})=>({role,name,count,average}))};
  }
  const top=role=>stats.filter(g=>g.role===role&&g.count>=4).sort((a,b)=>b.lift-a.lift)
    .slice(0,8).map(({name,count,average})=>({name,count,average}));
  return {score,profile:{movies:rows.length,mean:round(mean),directors:top('director'),actors:top('actor'),writers:top('writer'),genres:top('genre')}};
}
export function movies(db){
  return [...(db.ratings?.values()??[])].filter(f=>f.type==='Movie');
}
export function recommend(db,q={}){
  if(!db.watchlist)throw Error('watchlist.csv required');
  const model=train(movies(db));
  const items=[...db.watchlist.values()].filter(f=>f.type==='Movie'&&!db.ratings.has(f.id)
    &&(!q.maxMinutes||(f.minutes&&f.minutes<=q.maxMinutes))
    &&(!q.genre||f.genres.some(g=>g.toLowerCase()===q.genre.toLowerCase())));
  return {baseline:model.profile.mean,candidates:items.length,
    picks:items.map(model.score).sort((a,b)=>b.estimated-a.estimated).slice(0,q.limit??5)};
}
export function validate(db){
  const rows=movies(db).filter(f=>f.date).sort((a,b)=>a.date.localeCompare(b.date));
  if(rows.length<10)throw Error('Need 10 dated movies');
  const cutoff=rows[Math.floor(rows.length*.8)].date;
  const past=rows.filter(f=>f.date<cutoff),test=rows.filter(f=>f.date>=cutoff);
  const m=train(past);
  const mae=fn=>round(avg(test.map(f=>Math.abs(fn(f)-f.rating))));
  return {trained:past.length,heldOut:test.length,cutoff,mae:mae(f=>m.score(f).estimated),meanOnlyMAE:mae(()=>m.profile.mean)};
}
