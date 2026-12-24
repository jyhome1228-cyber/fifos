const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const game=read('game/game.js'),css=read('game/club-theme.css');
const context={};context.window=context;
vm.runInNewContext(read('game/match-view.js'),context);
vm.runInNewContext(game.slice(game.indexOf('function resultComparisonColors('),game.indexOf('function matchReport(')),context);
const club=(id,primaryColor)=>({id,primaryColor});
for(const [h,a] of [[club('h','#287d60'),club('a','#87263d')],[club('h','#87263d'),club('a','#287d60')],[club('h','#87263d'),club('a','#8a2542')],[club('h','#f3f6f9'),club('a','#ffffff')]]){
 const pitch=context.FIFOSPitch.colors(h,a),result=context.resultComparisonColors(h,a);
 assert.deepEqual({...result},{...pitch});
 assert.notEqual(pitch.home,pitch.away);
}
assert.match(game,/colors=resultComparisonColors\(h,a\)/);
assert.match(game,/f\[side\]===s\.previous\.clubId\?"own":"rival"/);
assert.match(game,/broadcast-stat-sides/);
assert.match(css,/\.broadcast-legend>span\.own\{order:-1;background:#fff/);
assert.match(css,/broadcast-event\[data-side=away\]\{border-left-color:var\(--broadcast-away\)\}/);
console.log('Live, full-time and comparison colours match actual pitch palette including close kit colours.');
