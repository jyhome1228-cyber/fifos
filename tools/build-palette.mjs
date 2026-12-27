// Run from the repository root with @napi-rs/canvas 0.1.100 installed.
import {createCanvas,loadImage} from '@napi-rs/canvas';
import fs from 'node:fs';
import '../game/engine.js';
import {sample} from '../game/portrait-palette.mjs';
const data=name=>JSON.parse(fs.readFileSync('data/'+name+'.json','utf8'));
const groups=new Map();
const roster=name=>data(name).teams.flatMap(t=>t.players);
const players=[...FIFOSCore.FILES.flatMap(roster),...roster('star-challenger-league'),...['elevos-legends','legend-elite-portraits','red-elite-portraits'].flatMap(n=>data(n).players)];
for(const player of players){
 const d=player.portrait||player.face,{path,cols=3,rows=3}=d;
 const col=d.column??Math.round(d.x*(cols-1)/100),row=d.row??Math.round(d.y*(rows-1)/100);
 if(!groups.has(path))groups.set(path,[]);
 groups.get(path).push({player,col,row,cols,rows});
}
const canvas=createCanvas(64,64),out={},hex=rgb=>rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
// Reviewed against the cards at match zoom. Backlighting, angled poses
// and vintage prints can obscure the actual crown contour.
const reviewed={
 'ESP2-M-05':[4,[168,128,78]],'ESP2-M-21':[0],'ESP2-M-11':[4],'ESP2-M-25':[1],
 'ESP2-M-06':[0,[32,26,25]],'ESP2-M-17':[4],
 'ELEVOS-LEGEND-021':[1],'ELEVOS-PIONEERS-008':[0,[92,78,66]],
 'ELEVOS-LOST-NATIONS-003':[4],'ELEVOS-LOST-NATIONS-018':[4,[41,29,26]],
 'ELEVOS-MOMENT-018':[4],'ELEVOS-LOST-NATIONS-022':[4,[36,25,21]],
 'ELEVOS-BALLON-018':[5],'ELEVOS-LOST-NATIONS-024':[1],
 'SC-01-P05':[6],'SC-01-P10':[4],'SC-01-P17':[4],'SC-01-P11':[1]
};
// Explicit silhouettes for angled heads, tied hair and vintage cards.
const silhouettes={
 "GER1-M-13": 7,
 "ESP2-P-22": 7,
 "ITA1-E-18": 7,
 "ESP2-H-26": 7,
 "ITA1-P-27": 7,
 "ESP2-H-17": 7,
 "ESP1-Q-10": 7,
 "ELEVOS-RED-020": 7,
 "ELEVOS-LOST-NATIONS-004": 7,
 "ITA1-G-27": 7,
 "ELEVOS-BALLON-005": 7,
 "GER1-J-24": 7,
 "ESP1-O-13": 7,
 "ELEVOS-LOST-NATIONS-015": 7,
 "ELEVOS-BALLON-011": 7,
 "ELEVOS-LOST-NATIONS-013": 7,
 "SC-02-P05": 7,
 "FRA1-I-14": 7,
 "GER2-N-20": 7,
 "FRA1-M-07": 7,
 "FRA1-H-26": 7,
 "ITA1-C-20": 7,
 "ESP1-Q-05": 7,
 "ESP1-B-05": 7,
 "GER2-L-19": 7,
 "ELEVOS-LOST-NATIONS-018": 8,
 "ELEVOS-LOST-NATIONS-022": 8,
 "ENG3-C-20": 8,
 "GER1-A-24": 9,
 "GER1-F-27": 9,
 "ENG2-A-07": 9,
 "ITA2-M-16": 9,
 "SC-03-P05": 9,
 "ELEVOS-LEGEND-005": 9,
 "GER1-G-05": 9,
 "ITA2-K-09": 9,
 "ESP2-I-26": 9,
 "FRA1-C-09": 9,
 "GER1-A-15": 9,
 "FRA1-C-18": 9,
 "GER1-G-27": 9,
 "ITA1-C-05": 9,
 "ITA1-H-23": 10,
 "ESP2-K-16": 10,
 "ESP1-Q-07": 10,
 "FRA1-M-20": 10,
 "ENG4-A-25": 10,
 "ESP2-M-16": 10,
 "FRA1-P-25": 10,
 "ITA1-H-11": 11,
 "ENG4-R-21": 12,
 "ESP1-P-13": 13,
 "GER1-G-13": 13,
 "GER2-D-25": 13,
 "GER2-Q-18": 13,
 "ENG2-W-07": 14,
 "GER2-O-14": 14,
 "FRA2-E-15": 14,
 "ITA1-C-23": 14,
 "GER1-I-13": 14,
 "GER1-J-23": 15,
 "GER1-M-23": 15,
 "ESP1-P-16": 15,
 "GER1-F-23": 15,
 "ESP1-H-16": 15,
 "GER1-J-13": 15,
 "ENG2-J-07": 15,
 "GER1-I-23": 15,
 "ENG4-I-13": 15,
 "ESP2-C-27": 15,
 "ESP2-E-27": 15,
 "FRA1-K-27": 15,
 "ITA1-G-05": 15,
 "ITA2-D-21": 15,
 "GER1-K-23": 15,
 "ITA1-P-22": 15,
 "SC-04-P09": 15,
 "ELEVOS-LOST-NATIONS-017": 16,
 "ESP1-P-04": 17,
 "GER1-J-27": 17,
 "GER1-K-27": 17,
 "ITA1-T-25": 17,
 "ENG4-L-19": 17,
 "ENG3-K-20": 17,
 "ESP2-I-22": 17,
 "ITA2-C-12": 17,
 "ITA2-D-12": 17,
 "GER1-C-27": 17,
 "ITA2-J-24": 17,
 "ITA2-G-16": 18,
 "ENG4-I-03": 18,
 "ESP1-P-08": 18,
 "ENG4-I-18": 18,
 "ENG4-I-05": 18,
 "ENG4-I-20": 18,
 "ENG4-I-24": 18,
 "ESP2-C-23": 18,
 "GER2-L-25": 18,
 "ESP1-B-25": 18,
 "GER2-Q-23": 18,
 "ESP1-B-16": 18,
 "ENG3-R-07": 18,
 "FRA2-E-17": 18,
 "ESP1-F-08": 18,
 "SC-11-P17": 18,
 "ESP2-E-23": 18,
 "ELEVOS-LOST-NATIONS-006": 19,
 "ITA2-A-02": 19,
 "ELEVOS-LOST-NATIONS-008": 19,
 "ELEVOS-LOST-NATIONS-019": 19,
 "GER1-J-12": 19,
 "ESP2-N-16": 19,
 "ITA2-G-26": 19,
 "ITA1-P-23": 19,
 "ITA1-J-23": 19,
 "ITA1-P-13": 19,
 "ELEVOS-LOST-NATIONS-023": 19,
 "ITA1-Q-23": 19,
 "ELEVOS-LOST-NATIONS-009": 19,
 "FRA1-F-23": 19,
 "SC-09-P05": 7,
 "ELEVOS-LOST-NATIONS-016": 7,
 "ELEVOS-RED-033": 7,
 "SC-09-P08": 7,
 "SC-07-P05": 7,
 "SC-03-P14": 7,
 "SC-04-P18": 7,
 "ELEVOS-BALLON-016": 7,
 "SC-13-P05": 7,
 "SC-03-P17": 7,
 "SC-14-P16": 7,
 "SC-03-P18": 7,
 "SC-02-P11": 7,
 "SC-02-P14": 7,
 "SC-10-P16": 7,
 "SC-12-P07": 7,
 "SC-01-P06": 7,
 "SC-07-P06": 7,
 "ELEVOS-LOST-NATIONS-012": 10,
 "ELEVOS-BALLON-018": 16,
 "ELEVOS-BALLON-012": 14,
 "SC-02-P09": 15,
 "SC-15-P14": 15,
 "SC-07-P14": 15,
 "SC-07-P11": 15,
 "SC-07-P07": 17,
 "ELEVOS-BALLON-001": 17,
 "ELEVOS-BALLON-007": 17,
 "SC-02-P18": 17,
 "ELEVOS-RED-036": 17,
 "ELEVOS-RED-044": 17,
 "SC-15-P08": 17,
 "SC-06-P16": 17,
 "SC-15-P17": 18,
 "SC-02-P07": 18,
 "SC-04-P11": 18,
 "SC-11-P04": 18,
 "SC-12-P17": 18,
 "SC-13-P14": 18,
 "SC-07-P17": 18,
 "SC-05-P08": 18,
 "ELEVOS-BALLON-008": 18,
 "SC-12-P04": 18,
 "SC-12-P11": 18,
 "ELEVOS-LOST-NATIONS-003": 19,
 "ELEVOS-LOST-NATIONS-010": 19,
 "ELEVOS-LOST-NATIONS-014": 19,
 "ELEVOS-LOST-NATIONS-005": 19,
 "SC-06-P06": 19,
 "ELEVOS-LOST-NATIONS-001": 19,
 "ESP2-M-05": 7,
 "ESP2-M-11": 7,
 "ESP2-M-17": 7,
 "ELEVOS-MOMENT-018": 8,
 "SC-01-P17": 15,
 "SC-01-P10": 7,
 "SC-01-P05": 18
};
let missing=0,low=0;
for(const [path,items] of groups){
 const image=await loadImage(path),key=path.slice('public/assets/players/'.length);
 const cells=out[key]=[];
 for(const {player,col,row,cols,rows} of items){
  const crop=[path,col/cols,row/rows,1/cols,1/rows];
  const colors=sample(image,crop,canvas);
  if(!colors.skin)Object.assign(colors,recover(key,image,crop,canvas));
  const [original,tint]=reviewed[player.id]||[];
  const cut=silhouettes[player.id]??original;
  if(tint)colors.hair=tint;
  if(cut>0)colors.bald=false;
  const {skin,hair,bald}=colors;
  if(!skin){missing++;console.log('missing',key,player.id);continue}
  if(skin[1]<85)low++;
  cells[row*cols+col]=hex(skin)+(hair?hex(hair):'')+Number(cut??haircut(canvas,colors)).toString(20)+(bald?'!':'');
 }
}
console.log({missing,low,players:players.length,sheets:groups.size});
if(missing)throw Error("Unresolved card colours");
const target='game/portrait-palette.mjs';
const source=fs.readFileSync(target,'utf8');
fs.writeFileSync(target,source.replace(/^const cardColors = .*;$/m,()=> 'const cardColors = '+JSON.stringify(out)+';'));
function recover(key,img,crop,canvas){
 // Offset keeper poses: head is below and to the side of the raised glove.
 const offset={'ger1/O-01.webp':[-.16,.18],'ger1/Q-01.webp':[.08,.24],'ger1/R-01.webp':[-.16,.18]}[key];
 if(offset){
  const [path,x,y,w,h]=crop;
  return sample(img,[path,x+w*offset[0],y+h*offset[1],w*.99,h*.8],canvas);
 }
 if(!key.startsWith('legends/'))return {};
 // Monochrome art: retain its lightness and use a shared warm tint.
 const data=canvas.getContext('2d').getImageData(0,0,64,64).data;
 const levels=[];
 for(let y=13;y<34;y++)for(let x=24;x<40;x++){
  const k=(y*64+x)*4;
  if(data[k+3]>208&&data[k]<226)levels.push(data[k]);
 }
 if(levels.length<50)return {};
 levels.sort((a,b)=>a-b);
 const v=levels[Math.floor(levels.length*.65)];
 return {skin:[Math.min(242,Math.round(v*1.23)),Math.round(v*.94),Math.round(v*.79)]};
}

// Choose the nearest available 3D silhouette from the upper contour and hairline.
function haircut(canvas,{skin,hair,bald}){
 if(bald||!hair)return '0';
 const px=canvas.getContext('2d').getImageData(0,0,64,64).data;
 const luma=([r,g,b])=>.25*r+.6*g+.15*b;
 const diff=luma(skin)-luma(hair);
 const columns=[];
 for(let x=18;x<46;x++){
  let top=-1,depth=0;
  for(let y=0;y<24;y++){
   const i=(64*y+x)*4,v=luma(px.subarray(i,i+3));
   if(px[i+3]<190||v>230)continue;
   if(top<0)top=y;
   if(y-top>11||v>luma(hair)+Math.max(12,diff*.46))break;
   depth++;
  }
  if(top>=0)columns.push({x,top,depth});
 }
 const center=columns.filter(c=>c.x>=25&&c.x<=38);
 if(center.length<7||diff<14)return '0';
 const mean=(a,k)=>a.reduce((s,c)=>s+c[k],0)/Math.max(1,a.length);
 const depths=columns.map(c=>c.depth).sort((a,b)=>b-a);
 const depth=mean(depths.slice(0,9).map(d=>({d})),'d'),top=mean(center,'top');
 const width=columns.filter(c=>c.top<top+5&&c.depth>=3).length;
 const l=center.filter(c=>c.x<32),r=center.filter(c=>c.x>=32);
 const slope=mean(l,'top')-mean(r,'top');
 const rough=mean(center.map((c,i)=>({d:i?Math.abs(c.top-center[i-1].top):0})),'d');
 if(depth<1.75)return '0';
 if(depth<3.4&&width<21)return '1';
 if(width>=22&&rough>.85&&depth>=5)return '7';
 if(width>=20&&rough>.6)return '4';
 if(l.length>=4&&r.length>=4&&Math.abs(slope)>1.35)return slope>0?'3':'2';
 if(rough>.8||width>24)return '4';
 if(depth>7.2&&rough>.68&&width>=18)return '9';
 if(depth>8&&width>=18&&rough<.32)return '17';
 if(depth>6.8)return '5';
 if(depth>4.5&&rough<.38)return '6';
 return '1';
}
