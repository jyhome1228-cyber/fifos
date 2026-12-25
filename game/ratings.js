"use strict";
(function(root){
 // Compact, versioned rows keep a full league season affordable in browser storage.
 const VERSION=1,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),rnd=n=>Math.round(n*10)/10;
 const fields=["id","position","minutes","rating","goals","assists","shots","onTarget","saves","conceded","yellow","red","cleanSheet"];
 function decode(row){return Object.fromEntries(fields.map((k,i)=>[k,row[i]]));}
 function rows(report,side){return (report?.ratings?.[side]||[]).map(decode);}
 function group(p){return p==="GK"?"GK":/^(CB|LB|RB|LWB|RWB|SW)$/.test(p)?"DEF":/^(DM|CDM|CM|CAM|AM|LM|RM)$/.test(p)?"MID":"ATT";}
 function evaluate(report){
  const sides=["home","away"],all=[];
  for(const side of sides){
   const other=side==="home"?"away":"home",initial=report[side+"XI"]||[],entry=new Map(initial.map(p=>[p.id,{minute:0,position:p.position}]));
   for(const c of report.changes||[])if(c.side===side&&c.type==="sub")entry.set(c.in,{minute:c.minute,position:c.position});
   const records=report.fitness?.[side]||[],t=report.timeline||[];
   for(const record of records){const e=entry.get(record.id);if(!e||record.minutes<=0)continue;const id=record.id,minutes=record.minutes,position=e.position,start=e.minute,end=start+minutes,active=x=>{
      const sub=(report.changes||[]).find(c=>c.type==="sub"&&c.stoppageMinute&&c.minute===x.minute&&(c.in===id||c.out===id));
      if(sub)return sub.in===id?(x.at??0)>sub.at:(x.at??0)<=sub.at;
      return x.minute>start&&x.minute<=end;
    };
    const own=t.filter(x=>x.side===side&&active(x)),opp=t.filter(x=>x.side===other&&active(x)),shots=own.filter(x=>x.playerId===id),goals=shots.filter(x=>x.type==="goal").length,assists=own.filter(x=>x.type==="goal"&&x.assistId===id).length,onTarget=shots.filter(x=>x.type!=="miss").length,saves=opp.filter(x=>x.keeperId===id&&x.type!=="goal"&&x.type!=="miss").length,conceded=opp.filter(x=>x.type==="goal").length,scored=own.filter(x=>x.type==="goal").length,
    cards=(report.incidents||[]).filter(x=>x.playerId===id&&x.side===side),yellow=cards.filter(x=>x.type==="yellow").length,red=cards.some(x=>x.type==="red")?1:0,g=group(position),cleanSheet=minutes>=60&&conceded===0?1:0,weight=Math.min(1,minutes/60);
    const vals=(report.possessions||[]).slice(start,end),pos=vals.length?vals.reduce((x,y)=>x+(side==="home"?y:100-y),0)/vals.length:report[side].possession;
    // The base is a game rating, never a change to player ability. Team-context terms are minute-weighted.
    let value=6.2+weight*(clamp(scored-conceded,-3,3)*.13)+goals*.9+assists*.58+Math.min(.34,onTarget*.07)-Math.min(.30,(shots.length-onTarget)*.045)-yellow*.18-red*1.35;
    if(g==="GK")value+=Math.min(1.5,saves*.13)+cleanSheet*.65-conceded*.26;
    else if(g==="DEF")value+=cleanSheet*.50-conceded*.17+weight*clamp((50-(report[other]?.possession||50))*.012,-.16,.16);
    else if(g==="MID")value+=weight*clamp((pos-50)*.023,-.32,.32)+cleanSheet*.18-conceded*.06;
    else value+=weight*clamp((pos-50)*.007,-.12,.12)-conceded*.025;
    all.push({side,id,position,minutes,rating:rnd(clamp(value,3,10)),goals,assists,shots:shots.length,onTarget,saves,conceded,yellow,red,cleanSheet});
   }
  }
  const rank=(a,b)=>b.rating-a.rating||b.goals-a.goals||b.assists-a.assists||b.saves-a.saves||b.minutes-a.minutes||a.id.localeCompare(b.id),
  eligible=all.filter(p=>p.minutes>=20),best=(eligible.length?eligible:all).slice().sort(rank)[0];
  return {version:VERSION,home:all.filter(p=>p.side==="home").map(p=>fields.map(k=>p[k])),away:all.filter(p=>p.side==="away").map(p=>fields.map(k=>p[k])),mom:best?{id:best.id,side:best.side,rating:best.rating}:null};
 }
 root.FIFOSRatings={VERSION,fields,rows,evaluate,group};
})(globalThis);
