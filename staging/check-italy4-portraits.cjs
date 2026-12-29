'use strict';
// Run from repository root with sharp installed. A component check detects detached
// neighboring atlas art and insufficient head clearance; it is not face recognition.
const sharp=require('sharp'),fs=require('node:fs'),assert=require('node:assert/strict');
async function check(){
 const issues=[];let count=0;
 const files=fs.readdirSync('staging/ita4').filter(f=>/^ITA4-[A-P]\.json$/.test(f)).sort();
 assert(files.length>0);
 for(const file of files){
  const club=JSON.parse(fs.readFileSync('staging/ita4/'+file));
  for(let s=0;s<3;s++){
   const {data,info}=await sharp(club.portraitSheets[s].path).ensureAlpha().raw().toBuffer({resolveWithObject:true});assert.equal(info.width,1254);assert.equal(info.height,1254);
   for(let q=0;q<9;q++){
    const row=q/3|0,col=q%3,n=418,seen=new Uint8Array(n*n),queue=new Int32Array(n*n),alpha=z=>data[((row*n+(z/n|0))*info.width+col*n+z%n)*4+3],components=[];
    for(let z=0;z<n*n;z++){if(seen[z])continue;seen[z]=1;if(alpha(z)<8)continue;let a=0,b=1,top=n;queue[0]=z;
     while(a<b){const i=queue[a++],x=i%n,y=i/n|0;top=Math.min(top,y);for(const j of [x>0?i-1:-1,x<n-1?i+1:-1,y>0?i-n:-1,y<n-1?i+n:-1])if(j>=0&&!seen[j]){seen[j]=1;if(alpha(j)>=8)queue[b++]=j}}
     if(b>60)components.push({area:b,top});
    }
    components.sort((a,b)=>b.area-a.area);count++;
    if(!components.length||components[0].top<3||components.slice(1).some(c=>c.area>=180))issues.push(club.players[s*9+q].id);
   }
  }
 }
 assert.equal(count,files.length*27);assert.deepEqual(issues,[]);console.log('PASS: '+count+' ITA4 alpha cells, no detached fragments >=180px or head top <3px.');
}
check().catch(e=>{console.error(e);process.exitCode=1});
