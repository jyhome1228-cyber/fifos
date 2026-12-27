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
let missing=0,low=0;
for(const [path,items] of groups){
 const image=await loadImage(path),key=path.slice('public/assets/players/'.length);
 const cells=out[key]=[];
 for(const {player,col,row,cols,rows} of items){
  const crop=[path,col/cols,row/rows,1/cols,1/rows];
  const colors=sample(image,crop,canvas);
  if(!colors.skin)Object.assign(colors,recover(key,image,crop,canvas));
  const {skin,hair,bald}=colors;
  if(!skin){missing++;console.log('missing',key,player.id);continue}
  if(skin[1]<85)low++;
  cells[row*cols+col]=hex(skin)+(hair?hex(hair):'')+(bald?'!':'');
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
