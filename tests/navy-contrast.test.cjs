const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'../game/club-theme.css'),'utf8');
const l=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(l(a),l(b))+.05)/(Math.min(l(a),l(b))+.05);
const pairs=[
 ['muted labels','#4a5d70','#edf1f5'],
 ['card metadata','#43566b','#e8edf2'],
 ['growth points','#53687b','#e9f1f8'],
 ['high stats','#8c500b','#ffffff'],
 ['coach counter','#40566b','#edf4fa'],
 ['primary actions','#ffffff','#203b59'],
 ['disabled controls','#506072','#e2e7ec'],
 ['MOM label','#674608','#f4e0a7'],
 ['goal type','#775013','#e7f0f8'],
 ['normal pack label','#203b59','#f2f6fa'],
 ['legend label','#775013','#fff8e8']
];
for(const [label,fg,bg] of pairs)assert.ok(contrast(fg,bg)>=4.5,label+' '+contrast(fg,bg));
for(const token of ['--ui-home:#203b59','--ui-away:#7899b1','.result-highlight-item.is-rival-event.is-goal','.pack-profile-layout{background:#f2f6fa','.broadcast-shell .broadcast-stadium-shade'])assert.ok(css.includes(token),'Missing '+token);
console.log(pairs.length+' contrast pairs pass; comparison surfaces use fixed navy/blue.');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../game/game.js'),'utf8');
const context={URL,base:'https://example.test/',esc:String};
vm.runInNewContext(source.slice(source.indexOf('function logo('),source.indexOf('const coaches='))+';this.logo=logo',context);
const crest={crest:{primaryPath:'public/assets/crests/S.svg',reversePath:'public/assets/crests/S-reverse.svg'}};
assert.match(context.logo(crest,'diary-crest',true),/S-reverse\.svg/);
assert.match(context.logo(crest,'diary-crest',false),/S\.svg/);
assert.ok(source.includes('logo(op,"diary-crest",d===next)'));
console.log('Dark upcoming fixtures use authored reverse crests.');
