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
let missing=0,low=0;
for(const [path,items] of groups){
 const image=await loadImage(path),key=path.slice('public/assets/players/'.length);
 const cells=out[key]=[];
 for(const {player,col,row,cols,rows} of items){
  const crop=[path,col/cols,row/rows,1/cols,1/rows];
  const colors=sample(image,crop,canvas);
  if(!colors.skin)Object.assign(colors,recover(key,image,crop,canvas));
  const [cut,tint]=reviewed[player.id]||[];
  if(tint)colors.hair=tint;
  if(cut>0)colors.bald=false;
  const {skin,hair,bald}=colors;
  if(!skin){missing++;console.log('missing',key,player.id);continue}
  if(skin[1]<85)low++;
  cells[row*cols+col]=hex(skin)+(hair?hex(hair):'')+(cut??haircut(canvas,colors))+(bald?'!':'');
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
 if(width>=20&&rough>.6)return '4';
 if(l.length>=4&&r.length>=4&&Math.abs(slope)>1.35)return slope>0?'3':'2';
 if(rough>.8||width>24)return '4';
 if(depth>6.8)return '5';
 if(depth>4.5&&rough<.38)return '6';
 return '1';
}
