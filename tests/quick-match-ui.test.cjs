const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('game/game.js','utf8');
const markupSource=source.match(/function quickLeft\(s\)\{[^\n]*\}\nfunction quickButton\(s,f\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(markupSource,'shared quick-match component');
const ctx=vm.createContext({state:{lineupDirty:false}});
vm.runInContext(markupSource,ctx);
const markup=(n,fixture={},dirty=false)=>{ctx.state.lineupDirty=dirty;return ctx.quickButton({quickLeft:n},fixture)};
const button=html=>html.match(/<button[^>]*data-action="quick-sim"[^>]*>[\s\S]*?<\/button>/)[0];
test('cup, European and playoff fixtures retain a disabled quick-match slot and clear reason',()=>{
 for(const fixture of [{cup:'4강 2차전'},{competition:'CEC'},{cup:'플레이오프',competition:'PO'}]){
  for(const n of [0,1,2]){
   const html=markup(n,fixture);
   assert.match(html,/class="fe-quick" data-restricted="true"/);
   assert.match(button(html),/ disabled>/);assert.match(button(html),/퀵매치<b>사용 불가<\/b>/);
   assert.match(html,/직접 진행해야 합니다/);assert.match(html,/횟수는 차감되지 않습니다/);
   assert.match(html,/class="fe-quick-info"/);assert.doesNotMatch(html,/class="fe-direct"/);
  }
 }
});
test('normal league preserves quota, dirty-lineup protection, and real disabled status',()=>{
 for(const n of [0,1,2]){
  const html=markup(n);
  assert.match(button(html),new RegExp(n+'/2'));
  assert.equal(/ disabled>/.test(button(html)),n===0);
  assert.doesNotMatch(html,/data-restricted/);
 }
 assert.match(button(markup(2,{},true)),/ disabled>/);
 assert.match(source,/if\(quick&&\(due\|\|!quickLeft\(prev\)\)\)throw Error/);
});
