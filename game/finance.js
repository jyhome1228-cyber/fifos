"use strict";
(function(root){
// In catalog order from data/brand-asset-catalog.json
const names=["VELTRON","NORDVANE","MEROVIA","AXENOR","ORBENTIS","KAVORA","TERAVOLT","LUMERIQ","VELOQ","ASTREVIA","SOLVENA","MIRAVO","BRENTIQ","ALDESSA","VIONEL","FRESQO","ORELLAN","NUVESSA","TAVIRO","BELVANT","KORVANT","RIVEXA","MONTIQ","DREVON","STELVIC","AEROVANT","NOVELTIS","FERRONEX","ZENTAVO","GRAVENOR","AVENTORA","BEXLON","CAVENTIQ","DOMERIS","ELVANDER","FALVORA","GILVERA","HORIZENZA","IVERNEX","JOVELIN","KELMORE","LORVANI","MAREVIA","NEVORA","OSTELIQ","PAVENTO","QUORVEL","ROSVANI","SORVEX","TRAVESSO","ULVANT","VARNIQ","WESTORA","XYLENT","YORVEX","ZAVENTIS","BRAVENZA","CORTELIQ","ELMAVEX","FOVENTRA"];
const types=["계약금","고정 수입","승리 수당","홈 관중","감독 성장"];
const partners=names.map((name,i)=>{
 const k=i%5,j=Math.floor(i/5);
 return {id:"SP"+String(i+1).padStart(3,"0"),name,type:types[k],
  upfront:[2300,600,900,800,500][k]+j*80,
  pay:[70,145,55,65,60][k]-j*3,
  win:[35,15,205,30,20][k]+(j%4)*5,
  gate:k===3?8+j%3:0,xp:k===4?3+j%3:0};
});
const leagueFactor=id=>({1:2,2:1.55,3:1.25,4:1}[Number(String(id||"").slice(3))]||1);
const revenueFactor=id=>1+(leagueFactor(id)-1)*.5;
function offerScale(c){
 const level=root.FIFOSPlayerPacks?.managerProgress(c).level||1,league=leagueFactor(c.leagueId);
 const manager=1+Math.min(30,Math.max(0,level-1))*.03;
 return {level,league,manager,multiplier:league*manager};
}
function offers(c){
 const {multiplier}=offerScale(c);
 return partners.map(p=>({...p,...Object.fromEntries(["upfront","pay","win","gate"].map(k=>[k,Math.round(p[k]*multiplier)]))}));
}
function current(c){
 if(c.sponsor?.season!==c.season)return null;
 const p=partners.find(p=>p.id===c.sponsor.id);if(!p)return null;
 // Previously signed contracts keep their original base amounts.
 const agreed=c.sponsor.terms;
 return agreed?{...p,...Object.fromEntries(["upfront","pay","win","gate","xp"].filter(k=>Number.isSafeInteger(agreed[k])&&agreed[k]>=0).map(k=>[k,agreed[k]]))}:p;
}
function sign(c,id){
 const p=offers(c).find(x=>x.id===id);
 if(!p||current(c)||c.completedSeason)throw Error("현재 계약할 수 없습니다.");
 return {...c,sponsor:{season:c.season,id,terms:Object.fromEntries(["upfront","pay","win","gate","xp"].map(k=>[k,p[k]]))},sponsorIncome:(c.sponsorIncome||0)+p.upfront};
}
function payroll(c,t){
 const count=c.fixtures.filter(f=>[f.home,f.away].includes(c.clubId)).length||1;
 const annual=t.players.reduce((v,p)=>{const term=root.ClubDesk.terms(c,p);return v+(term&&!term.expired?term.wage:0)},0);
 const n=Object.values(c.finances||{}).filter(r=>r.season===c.season&&!r.cup).length;
 const remaining=c.completedSeason?0:Math.max(0,count-n);
 const paid=Math.round(n*annual/count);
 return {annual,remaining,due:remaining?Math.round((n+1)*annual/count)-paid:0,projected:remaining?annual-paid:0};
}
function transfers(c){
 const fees=k=>(c[k]||[]).slice(c.transferStart?.[k]||0).reduce((sum,row)=>sum+row.fee,0);
 const payments=c.contractPayments||[];
 // Legacy payments have no season. Only attribute them when the save has never rolled over.
 const unknown=r=>!r.season&&!!c.seasonCarry;
 const contracts=payments.filter(r=>r.season===c.season||(!r.season&&!unknown(r))).reduce((sum,r)=>sum+r.cost,0);
 const sold=fees("sales"),bought=fees("signings");
 return {sold,bought,contracts,net:sold-bought-contracts,partial:payments.some(unknown)};
}
function distribution(l,id){
 const wages=l.teams.map(t=>t.players.reduce((v,p)=>v+Math.max(150,Math.round((p.overall-45)**2*.075)*10),0));
 // Fix broadcast terms to opening squads. Buying players cannot raise the payout.
 const rounds=2*l.teams.length-2,opening=wages[l.teams.findIndex(t=>t.id===id)]/rounds;
 const median=wages.sort((a,b)=>a-b)[Math.floor(wages.length/2)]/rounds;
 return Math.round(revenueFactor(l.id)*Math.max(opening-260,Math.min(opening*.85,median*.65)));
}
function post(c,f,key,t,l,cup){
 if(c.finances?.[key]||c.matchRewards?.[key]||![f.home,f.away].includes(c.clubId)||!Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals))return c;
 const p=current(c),home=f.home===c.clubId,win=f.penaltyWinner?f.penaltyWinner===c.clubId:(f.homeGoals-f.awayGoals)*(home?1:-1)>0;
 const past=Object.values(c.finances||{}).filter(x=>x.season===c.season);
 const form=past.slice(-5).filter(x=>x.win).length;
 const attendance=home?Math.floor((t.stadium?.capacity||10000)*Math.min(1,.72+.04*form+(cup ? .05 : 0)+((c.fans??60)-60)*.002)):0;
 const gate=Math.round(180*revenueFactor(c.leagueId)*Math.sqrt(attendance/20000)),wages=cup?0:payroll(c,t).due,tv=cup?0:distribution(l,c.clubId);
 const sponsor=p?p.pay+(win?p.win:0)+Math.floor(attendance*p.gate/1000):0;
 const xp=p?.xp&&(past.filter(x=>x.partner===p.id).length+1)%p.xp===0?1:0;
 const r={season:c.season,round:f.round,cup,home,win,opponent:home?f.away:f.home,attendance,gate,wages,tv,sponsor,partner:p?.id,xp,base:win?450:300};
 return {...c,finances:{...c.finances,[key]:r}};
}
root.ClubFinance={types,partners,offers,offerScale,sign,post,current,payroll,distribution,transfers};
})(globalThis);
