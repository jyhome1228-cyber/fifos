const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'game/game.js'),'utf8');
const ctx={};
vm.runInNewContext(source.slice(source.indexOf('function colorLuminance('),source.indexOf('function clubTint('))+';Object.assign(this,{clubColor,readableClubColor,colorLuminance});',ctx);
let total=0,crests=0,pending=0,leagues=0,minContrast=Infinity;
for(const file of fs.readdirSync(path.join(root,'data')).filter(x=>/division-\d+\.json$/.test(x))){
 leagues++;
 const league=JSON.parse(fs.readFileSync(path.join(root,'data',file),'utf8'));
 for(const t of league.teams){
  total++;
  const raw=ctx.clubColor(t),safe=ctx.readableClubColor(raw),contrast=1.05/(ctx.colorLuminance(safe)+.05);
  minContrast=Math.min(minContrast,contrast);
  assert.match(raw,/^#[0-9a-f]{6}$/i,t.id);
  assert.ok(contrast>=5,t.id+' contrast '+contrast);
  const opts=[t.crest?.primaryColor,t.primaryColor,t.secondaryColor,t.crest?.reverseColor];
  const expected=opts.find(c=>/^#[0-9a-f]{6}$/i.test(c||'')&&ctx.colorLuminance(c)<.80);
  assert.equal(raw,expected||'#363636',t.id+' palette');
  if(!t.crest?.primaryPath){pending++;continue}
  for(const key of ['primaryPath','reversePath']){
   const asset=path.join(root,t.crest[key]);
   assert.ok(fs.existsSync(asset),t.id+' missing '+key);
   assert.match(fs.readFileSync(asset,'utf8'),/<svg\b/,t.id+' invalid SVG');
   crests++;
  }
 }
}
assert.equal(leagues,12);
assert.ok(total>0);
assert.equal(crests+pending*2,total*2);
assert.equal(ctx.clubColor({primaryColor:'#ffffff',secondaryColor:'#BC3440'}),'#BC3440');
console.log({total,crests,pending,minContrast:minContrast.toFixed(2)});
