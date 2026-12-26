import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('staging a 3D match does not allocate a hidden 2D stadium, fallback draws the latest frame',async()=>{
 const canvas={hidden:true,style:{}},host={dataset:{}};
 let allocated=0,drawn=[],freed=0;
 const scope={FIFOSPitch:{
  spatialFrame:(_s,m,q)=>({minute:m,q}),
  mount(){allocated++;return {drawModel(_s,model){drawn.push(model.q);},destroy(){freed++;}};}
 },FIFOSSpatial:{STEPS:50}};
 vm.runInNewContext(readFileSync(new URL('../game/match-display.js',import.meta.url),'utf8'),scope);
 const controller=scope.FIFOSMatchDisplay.mount(canvas,host,null,null,async()=>({mount:()=>Promise.reject(Error('WebGL unavailable'))}));
 const session={frames:[],fixture:{report:{timeline:[]}}};
 controller.spatial(session,1,0,true);
 controller.setMode('3d');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(allocated,0);
 canvas.hidden=false;
 controller.spatial(session,1,.1);
 controller.spatial(session,1,.2);
 assert.equal(allocated,1);
 assert.deepEqual(drawn,[.1,.2]);
 controller.destroy();controller.destroy();assert.equal(freed,1);
});

test('the portrait worker receives one group per local sheet, reuses crops and releases itself',async()=>{
 const events=[];
 class Worker{
  postMessage(groups){events.push(groups);}
  terminate(){events.push('closed');}
 }
 const scope={Worker,OffscreenCanvas:class{},createImageBitmap(){},document:{},Image:class{},URL,location:{origin:'https://example.test'},setTimeout,clearTimeout};
 scope.Worker=class extends Worker{constructor(){super();scope.worker=this;}};
 const source=readFileSync(new URL('../game/portrait-palette.mjs',import.meta.url),'utf8');
 vm.runInNewContext(source.replaceAll('import.meta.url','"https://example.test/game/portrait-palette.mjs"').replaceAll('export function','function'),scope);
 const path='public/assets/players/test.webp',face={path,cols:3,rows:3,x:0,y:0};
 const players=[{id:'a',face},{id:'b',face:{...face,x:50}},{id:'c',face},{id:'d',face:{...face,path:'https://example.com/private'}}];
 scope.warmPalettes(players);
 const first=scope.worker;
 scope.warmPalettes(players);
 assert.equal(first,scope.worker);assert.equal(events.length,1);
 assert.equal(events[0].length,1);assert.equal(events[0][0].length,2);
 const ready=new Promise(resolve=>scope.getPalette(players[0],resolve));
 scope.worker.onmessage({data:{path,results:[{skin:[40,20,16]},{hair:[20,20,20]}]}});
 assert.equal((await ready).skin[0],40);
 assert.equal(scope.getPalette(players[1]).hair[0],20);
 assert.equal(scope.getPalette(players[2]).id,'c');
 assert.equal(scope.getPalette(players[2]).skin[0],40);
 assert.equal(events.at(-1),'closed');
});

test('a cancelled warm-up releases its renderer before a new pitch allocates one',async()=>{
 const scope={FIFOSPitch:{spatialFrame:()=>({minute:1})},FIFOSSpatial:{STEPS:50}};
 vm.runInNewContext(readFileSync(new URL('../game/match-display.js',import.meta.url),'utf8'),scope);
 const steps=[],settle=()=>new Promise(resolve=>setImmediate(resolve));
 let finish;
 function open(id){
  const api=scope.FIFOSMatchDisplay.mount({hidden:true,style:{}},{dataset:{}},null,null,async()=>({
   async mount(){
    steps.push('start '+id);
    if(id===1)await new Promise(resolve=>{finish=resolve;});
    return {destroy(){steps.push('free '+id);},setCamera(){},draw(){steps.push('draw '+id);}};
   }
  }));
  api.spatial({frames:[],fixture:{report:{timeline:[]}}},1,0);
  api.setMode('3d');
  return api;
 }
 const first=open(1);await settle();first.destroy();
 const second=open(2);await settle();
 assert.deepEqual(steps,['start 1']);
 finish();await settle();second.destroy();
 assert.deepEqual(steps,['start 1','free 1','start 2','draw 2','free 2']);
});
