const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../game/game.js'),'utf8');
const values={};
const clubs={red:{id:'red',primaryColor:'#B51F31'},blue:{id:'blue',primaryColor:'#4198CF'},black:{id:'black',primaryColor:'#343434'}};
const ctx={state:{page:'dashboard',career:{clubId:'red'}},rawClub:id=>clubs[id],el:{style:{setProperty(k,v){values[k]=v}},dataset:{}}};
vm.runInNewContext(source.slice(source.indexOf('function colorLuminance('),source.indexOf('function crestFamily('))+';this.api={applyClubTheme,clubTint}',ctx);
for(const page of ['dashboard','prematch','live','wizard','launch']){
 ctx.state.page=page;ctx.state.step=4;
 for(const id of Object.keys(clubs)){
  ctx.state.club=id;ctx.state.career.clubId=id;
  ctx.api.applyClubTheme();
  assert.equal(values['--theme-brand'],'#254B74',page+' '+id);
  assert.equal(values['--theme-ui'],'#203B59');
  assert.match(ctx.api.clubTint(clubs[id]),/--club-color:#203B59/);
  assert.ok(ctx.api.clubTint(clubs[id]).includes('--team-kit:'+clubs[id].primaryColor));
 }
}
console.log('15 club and page combinations share the fixed navy interface.');
