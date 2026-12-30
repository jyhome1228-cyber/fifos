const sharp=require('sharp'),fs=require('fs'),path=require('path');
(async()=>{
let all=[],pages=[],issues=[],features=[];for(let k=0;k<16;k++){
const t=String.fromCharCode(65+k),club=JSON.parse(fs.readFileSync('staging/ger4/GER4-'+t+'.json'));
for(let s=0;s<3;s++){
 const {data,info}=await sharp(club.portraitSheets[s].path).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 for(let q=0;q<9;q++){
  const row=q/3|0,col=q%3,n=418,p=club.players[s*9+q],id=p.id,seen=new Uint8Array(n*n),queue=new Int32Array(n*n),a=i=>data[(((row*n+(i/n|0))*info.width+col*n+i%n)*4)+3],comps=[];
  for(let z=0;z<n*n;z++){if(seen[z])continue;seen[z]=1;if(a(z)<8)continue;let start=0,end=1,miX=n,miY=n,maX=0,maY=0;queue[0]=z;while(start<end){const i=queue[start++],x=i%n,y=i/n|0;miX=Math.min(miX,x);miY=Math.min(miY,y);maX=Math.max(maX,x);maY=Math.max(maY,y);for(const j of [x>0?i-1:-1,x<n-1?i+1:-1,y>0?i-n:-1,y<n-1?i+n:-1])if(j>=0&&!seen[j]){seen[j]=1;if(a(j)>=8)queue[end++]=j;}}if(end>60)comps.push([end,miX,miY,maX,maY]);}
  comps.sort((a,b)=>b[0]-a[0]);let top=comps[0]?.[2]??0;let main=comps[0];let fragments=comps.slice(1).filter(x=>x[0]>=180);if(top<3||fragments.length||!main)issues.push({id,comps:comps.slice(0,4)});
  const full=await sharp(data,{raw:info}).extract({left:col*n,top:row*n,width:n,height:n}).resize(112,112).flatten({background:'#e4e6e9'}).png().toBuffer();
  // approximate central head crop for perceptual duplicate screening; no identity recognition.
  const y=Math.min(177,top),height=Math.min(225,418-y),x=104,width=210;
  const face=await sharp(data,{raw:info}).extract({left:col*n+x,top:row*n+y,width,height}).resize(32,32,{fit:'fill'}).flatten({background:'#d8d8d8'}).greyscale().raw().toBuffer();
  let avg=face.reduce((a,b)=>a+b,0)/face.length,sd=Math.sqrt(face.reduce((a,b)=>a+(b-avg)**2,0)/face.length)||1;
  const v=Array.from(face,x=>(x-avg)/sd);features.push({id,v});
  all.push({id,full,top,main,comps:comps.slice(0,4)});
 }
}}
for(let g=0;g<4;g++){
 let cells=all.slice(g*108,(g+1)*108);const tiles=[];
 for(let i=0;i<cells.length;i++){let x=(i%12)*116,y=(i/12|0)*132;tiles.push({input:cells[i].full,left:x,top:y});let txt=Buffer.from('<svg width="112" height="20"><rect width="112" height="20" fill="#fff"/><text x="56" y="14" text-anchor="middle" font-family="sans-serif" font-size="11">'+cells[i].id.replace('GER4-','')+'</text></svg>');tiles.push({input:txt,left:x,top:y+112});}
 await sharp({create:{width:1392,height:1188,channels:3,background:'#fff'}}).composite(tiles).png().toFile('/tmp/ger4-review-'+g+'.png');
}
let pairs=[];for(let i=0;i<features.length;i++)for(let j=i+1;j<features.length;j++){const a=features[i],b=features[j];let corr=0;for(let k=0;k<1024;k++)corr+=a.v[k]*b.v[k];corr/=1024;if(corr>.74)pairs.push({a:a.id,b:b.id,corr:Math.round(corr*1000)/1000})}
pairs.sort((a,b)=>b.corr-a.corr);
fs.writeFileSync('/tmp/ger4-audit.json',JSON.stringify({count:all.length,issues,similarPairCount:pairs.length,pairs:pairs.slice(0,100)},null,2));console.log('count',all.length,'alpha flags',issues.length,'similar pairs',pairs.length);console.log(JSON.stringify(issues));console.log(JSON.stringify(pairs.slice(0,35)));if(issues.length||all.length!==432)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1})

