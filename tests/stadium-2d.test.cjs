"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test");
require("../game/stadium-2d.js");require("../game/lineup.js");require("../game/match-view.js");
const S=globalThis.FORZAStadium2D,P=globalThis.FIFOSPitch;
const [home,away]=require("../data/england-division-1.json").teams;
const G={left:62,right:978,top:52,bottom:568};
function layer(){
 const counts={},ctx=new Proxy({},{
  get(target,key){if(key==="counts")return counts;if(key in target)return target[key];
   if(key==="createLinearGradient"||key==="createRadialGradient")return ()=>({addColorStop(){}});
   return (...args)=>{counts[key]=(counts[key]||0)+1;};
  },
  set(target,key,value){target[key]=value;return true;}
 });
 return {getContext:()=>ctx};
}
test("stadium art uses actual home capacity, club colors and local fictional sponsors",()=>{
 const stadium=S.profile(home,away),reverse=S.profile(away,home);
 assert.equal(stadium.capacity,home.stadium.capacity);
 assert.equal(stadium.home,home.crest.primaryColor);assert.equal(stadium.away,away.crest.primaryColor);
 assert.notEqual(stadium.key,reverse.key);assert.equal(stadium.sponsors.length,8);
 assert.ok(stadium.sponsors.every(id=>/^SP0[0-6][0-9]$/.test(id)));
 assert.deepEqual(S.stadiumTexture(12,4),S.stadiumTexture(12,4));
});
test("static grass/crowd is cached, and only one image is drawn for each subsequent frame",()=>{
 const layers=[],painter=S.createPainter(1040,620,G,()=>{const l=layer();layers.push(l);return l;}),target=layer().getContext();
 const venue=S.profile(home,away);painter.draw(target,venue);
 assert.equal(layers.length,2);const grass=layers[0].getContext().counts.fillRect;assert.ok(grass>40000);
 const compositeBlits=layers[1].getContext().counts.drawImage;
 for(let i=0;i<60;i++)painter.draw(target,venue);
 assert.equal(layers.length,2);assert.equal(layers[0].getContext().counts.fillRect,grass);assert.equal(layers[1].getContext().counts.drawImage,compositeBlits);
 assert.equal(target.counts.drawImage,61);
 painter.draw(target,S.profile(away,home));assert.equal(layers.length,4);painter.destroy();
});
test("kickoff, animated scenes and replay retain home stadium and 22-player positions for away managers",()=>{
 const event={type:"goal",minute:12,side:"home",playerId:home.startingXI[9]};
 const homeXI=home.startingXI.map(id=>({id})),awayXI=away.startingXI.map(id=>({id}));
 const fixture={home:home.id,away:away.id,report:{homeFormation:home.formation,awayFormation:away.formation,incidents:[],homeXI,awayXI,timeline:[event],changes:[]}};
 const live={fixture,team:away,opponent:home,ownHome:false,minute:0,trace:[{minute:0,homeModel:homeXI,awayModel:awayXI}]};
 const kickoff=P.kickoffFrame(live);
 assert.equal(kickoff.players.length,22);assert.equal(kickoff.venue.key,S.profile(home,away).key);
 const scene=P.createScene(live,12,event),frame=P.sample(scene,.85);
 assert.equal(frame.players.length,22);assert.equal(frame.venue.key,kickoff.venue.key);
 const replay=P.replayScene(P.replaySession(fixture,home,away),event);
 assert.ok(replay);assert.equal(P.sample(replay,.85).venue.key,kickoff.venue.key);
});
test("a 3D loading preview keeps markers and the ball, but reserves full stadium paint for 2D",()=>{
 const homeXI=home.startingXI.map(id=>({id})),awayXI=away.startingXI.map(id=>({id}));
 const fixture={home:home.id,away:away.id,report:{homeFormation:home.formation,awayFormation:away.formation,incidents:[],homeXI,awayXI,timeline:[]}};
 const live={fixture,team:away,opponent:home,ownHome:false,minute:0,trace:[{minute:0,homeModel:homeXI,awayModel:awayXI}]};
 const model=P.kickoffFrame(live),canvas={...layer(),addEventListener(){},removeEventListener(){}};
 canvas.getContext().measureText=text=>({width:String(text).length*8});
 let paints=0;
 const create=S.createPainter;
 S.createPainter=()=>({draw(){paints++;},destroy(){}});
 try{
  const renderer=P.mount(canvas);
  renderer.drawModel(live,model,true);
  assert.equal(paints,0);
  assert.ok(canvas.getContext().counts.arc>=23);
  renderer.drawModel(live,model,false);
  assert.equal(paints,1);
  renderer.destroy();
 }finally{S.createPainter=create;}
});
