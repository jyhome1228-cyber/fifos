const {test}=require('node:test');
const assert=require('node:assert/strict');
const {launcher,NAME}=require('../game-launch.js');
const url='https://forzaeleven.com/game/';
function mock(mobile=false,existing=false,blocked=false){
 let opens=[],replaces=[],focused=0;
 const handle={closed:false,location:{href:existing?url:'about:blank',replace(v){replaces.push(v);this.href=v}},focus(){focused++}};
 const window={location:new URL('https://forzaeleven.com/guide/'),matchMedia:()=>({matches:mobile}),screen:{availWidth:1440,availHeight:900,availLeft:0,availTop:0},open(...args){opens.push(args);return blocked?null:handle}};
 return {window,handle,opens,replaces,focused:()=>focused};
}
test('desktop opens one centered named window and preserves game on repeated click',()=>{let m=mock(),l=launcher(m.window);assert.equal(l.open(url),true);assert.equal(m.opens[0][1],NAME);assert.match(m.opens[0][2],/popup=yes,width=1324,height=810,left=58,top=45/);assert.deepEqual(m.replaces,[url]);assert.equal(l.open(url),true);assert.equal(m.opens.length,1);assert.equal(m.replaces.length,1);assert.equal(m.focused(),2)});
test('another portal page can find existing game without navigation',()=>{let m=mock(false,true);assert.equal(launcher(m.window).open(url),true);assert.equal(m.replaces.length,0)});
test('mobile requests named tab without forced window dimensions',()=>{let m=mock(true);assert.equal(launcher(m.window).open(url),true);assert.equal(m.opens[0][2],'');assert.deepEqual(m.replaces,[url])});
test('blocked popup returns false for explicit fallback',()=>{let m=mock(false,false,true);assert.equal(launcher(m.window).open(url),false)});
test('does not open cross-origin or non-game links',()=>{let m=mock(),l=launcher(m.window);assert.equal(l.open('https://example.org/game/'),false);assert.equal(l.open('https://forzaeleven.com/updates/'),false);assert.equal(m.opens.length,0)});
test('preserves project subpath route on GitHub pages',()=>{let m=mock();m.window.location=new URL('https://jyhome1228-cyber.github.io/fifos/');assert.equal(launcher(m.window).open('https://jyhome1228-cyber.github.io/fifos/game/'),true)});
