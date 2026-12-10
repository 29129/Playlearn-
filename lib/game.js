const str=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
export function validateGame(g){
 if(!g||!str(g.title,100)||!str(g.mission,500)||!str(g.lesson,500)||!['forest','city','space','lab'].includes(g.theme)||!int(g.turns,4,8))return false;
 if(!Array.isArray(g.metrics)||g.metrics.length!==3||!g.metrics.every(m=>m&&str(m.name,35)&&int(m.initial,0,100)&&int(m.target,0,100)&&['min','max'].includes(m.direction)))return false;
 if(!Array.isArray(g.actions)||g.actions.length!==4||!g.actions.every(a=>a&&str(a.name,60)&&str(a.description,180)&&str(a.explanation,300)&&Array.isArray(a.effects)&&a.effects.length===3&&a.effects.every(v=>int(v,-30,30))))return false;
 const win=v=>g.metrics.every((m,i)=>m.direction==='min'?v[i]>=m.target:v[i]<=m.target);
 const initial=g.metrics.map(m=>m.initial);
 if(win(initial))return false;
 let states=[initial];
 for(let t=1;t<=g.turns;t++){
  let next=new Map();
  for(const v of states)for(const a of g.actions){const s=v.map((n,i)=>Math.max(0,Math.min(100,n+a.effects[i])));if(win(s))return t>1;next.set(s.join(','),s)}
  states=[...next.values()];
 }
 return false;
}
