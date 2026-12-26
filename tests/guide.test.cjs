// Dependency-free data and rendering regression tests. Run: node tests/guide.test.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),leagueFiles=['england-division-1','england-division-2','england-division-3','england-division-4','germany-division-1','germany-division-2','france-division-1','france-division-2','italy-division-1','italy-division-2'],data=leagueFiles.map(n=>JSON.parse(fs.readFileSync(path.join(root,'data',n+'.json'),'utf8')));
const audit=JSON.parse(fs.readFileSync(path.join(root,'data','portrait-clips.json'),'utf8'));
const elements=new Map(),listeners=new Map();
const document={currentScript:{src:'https://example.test/fifos/app.js'},getElementById(id){if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',value:'',open:false,addEventListener(type,fn){listeners.set(id+':'+type,fn)},showModal(){this.open=true},close(){this.open=false}});return elements.get(id)},querySelectorAll(){return []}};
const context=vm.createContext({URL,document,history:{replaceState(_state,_title,hash){context.location.hash=hash}},window:{addEventListener(){},scrollTo(){}},location:{hash:'#clubs'},console,fetch:async url=>({ok:true,json:async()=>url.includes('portrait-clips')?audit:data[leagueFiles.findIndex(n=>url.includes(n+'.json'))]})});
const run=code=>vm.runInContext(code,context);
// Mirror database/index.html. The league guide shares the game's promotion rules.
const html=fs.readFileSync(path.join(root,'database/index.html'),'utf8');
assert.match(html,/defer src="\.\.\/game\/competitions\.js[^"]*"[\s\S]*defer src="\.\.\/app\.js/);
vm.runInContext(fs.readFileSync(path.join(root,'game/competitions.js'),'utf8'),context);context.window.FIFOSCompetitions=context.FIFOSCompetitions;
vm.runInContext(fs.readFileSync(path.join(root,'data/player-profiles.js'),'utf8'),context);context.window.FORZAPlayerProfiles=context.FORZAPlayerProfiles;
vm.runInContext(fs.readFileSync(path.join(root,'player-cards.js'),'utf8'),context);context.window.FIFOSPlayerCards=context.FIFOSPlayerCards;
vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),context);
setTimeout(async()=>{
  const get=id=>document.getElementById(id),count=(id,needle)=>(get(id).innerHTML.match(new RegExp(needle,'g'))||[]).length;
  const clubTotal=data.reduce((n,d)=>n+d.teams.length,0),rivalTotal=data.reduce((n,d)=>n+d.rivalries.length,0);assert.equal(run('teams.length'),clubTotal);const rosterTotal=data.flatMap(d=>d.teams).reduce((n,t)=>n+t.players.length,0);assert.equal(run('players.length'),rosterTotal);
  // Staged teams already have portrait clips before their leagues go live.
  // Check the complete asset index independently of the playable roster.
  const portraitIds=fs.readdirSync(path.join(root,'data'))
    .filter(file=>/-division-\d+\.json$/.test(file))
    .flatMap(file=>JSON.parse(fs.readFileSync(path.join(root,'data',file),'utf8')).teams)
    .flatMap(team=>(team.players||[]).map(player=>player.id));
  assert.deepEqual(Object.keys(audit.clips).sort(),portraitIds.sort());
  assert.equal(Object.keys(audit.offsetY).length,25);assert.equal(run('rivalries.length'),rivalTotal);
  for(const row of [0,1,2])for(const col of [0,1,2]){
    const style=run('portrait({portrait:'+JSON.stringify({row,column:col,path:'public/assets/players/J-01.webp'})+'})');
    assert.ok(style.includes('background-position:'+col*50+'% '+row*50+'%'));
    assert.ok(style.includes('--seam-top:'+(row>0?'3%':'0%')));
    assert.ok(style.includes('--seam-left:'+(col>0?'7%':'0%')));
    assert.ok(style.includes('--seam-right:'+(col<2?'7%':'0%')));
    assert.ok(style.includes('--seam-bottom:'+(row<2?'3%':'0%')));
  }
  // Guard the restored I-03 asset against truncated or corrupted WebP uploads.
  const restored=fs.readFileSync(path.join(root,'public/assets/players/I-03.webp'));
  assert.equal(restored.toString('ascii',0,4),'RIFF');
  assert.equal(restored.toString('ascii',8,12),'WEBP');
  assert.equal(restored.readUInt32LE(4)+8,restored.length);
  assert.equal(restored.toString('ascii',12,16),'VP8X'); assert.ok(restored[20]&0x10,'I-03 must have real alpha transparency');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-I-'+i],[0,0,418,0,418,418,0,418],'Use full-cell placement, not a hand-cut silhouette');
  assert.equal(require('node:crypto').createHash('sha256').update(restored).digest('hex'),'d0f36708a3224209cfd1ab0f2c29646511e526fd33dc5513f7226bfd23ab3045');
  assert.ok(run('portrait(playerById.get("ENG1-I-27"))').includes('I-03.webp?v=abb0eb2b'));
  const jSheet=fs.readFileSync(path.join(root,'public/assets/players/J-03.webp'));
  assert.equal(jSheet.toString('ascii',0,4),'RIFF');assert.equal(jSheet.toString('ascii',8,12),'WEBP');assert.equal(jSheet.readUInt32LE(4)+8,jSheet.length);assert.ok(jSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(jSheet).digest('hex'),'d44625b2250ad8456632b3004222453066922e397132be02a328b91a565ad6d6');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-J-'+i],[0,0,418,0,418,418,0,418]);
  const kSheet=fs.readFileSync(path.join(root,'public/assets/players/K-03.webp'));
  assert.equal(kSheet.toString('ascii',0,4),'RIFF');assert.equal(kSheet.toString('ascii',8,12),'WEBP');assert.equal(kSheet.readUInt32LE(4)+8,kSheet.length);assert.ok(kSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(kSheet).digest('hex'),'16f1db932bad649886fa4d394cfdef974400f0f0ed375fad25155ec3313cacb5');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-K-'+i],[0,0,418,0,418,418,0,418]);
  const lSheet=fs.readFileSync(path.join(root,'public/assets/players/L-03.webp'));
  assert.equal(lSheet.toString('ascii',0,4),'RIFF');assert.equal(lSheet.toString('ascii',8,12),'WEBP');assert.equal(lSheet.readUInt32LE(4)+8,lSheet.length);assert.ok(lSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(lSheet).digest('hex'),'72496c6b47a29b18b722a278a2754d72a6c9631d198b60348e531e1e37640051');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-L-'+i],[0,0,418,0,418,418,0,418]);
  const mSheet=fs.readFileSync(path.join(root,'public/assets/players/M-03.webp'));
  assert.equal(mSheet.toString('ascii',0,4),'RIFF');assert.equal(mSheet.toString('ascii',8,12),'WEBP');assert.equal(mSheet.readUInt32LE(4)+8,mSheet.length);assert.ok(mSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(mSheet).digest('hex'),'fd9738169c3640de0fde3262093d18877b80e8fc49857310b68e3233921893c2');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-M-'+i],[0,0,418,0,418,418,0,418]);
  const nSheet=fs.readFileSync(path.join(root,'public/assets/players/N-03.webp'));
  assert.equal(nSheet.toString('ascii',0,4),'RIFF');assert.equal(nSheet.toString('ascii',8,12),'WEBP');assert.equal(nSheet.readUInt32LE(4)+8,nSheet.length);assert.ok(nSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(nSheet).digest('hex'),'d749c13f1a80a0bbb08216e22959c03dd9b63b93bc1851e3f2dda802c458c714');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-N-'+i],[0,0,418,0,418,418,0,418]);
  const oSheet=fs.readFileSync(path.join(root,'public/assets/players/O-03.webp'));
  assert.equal(oSheet.toString('ascii',0,4),'RIFF');assert.equal(oSheet.toString('ascii',8,12),'WEBP');assert.equal(oSheet.readUInt32LE(4)+8,oSheet.length);assert.ok(oSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(oSheet).digest('hex'),'660af17232f9dfebfa2cce78d9e558b118bd543becf4d3965c298fe04fb3bac6');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-O-'+i],[0,0,418,0,418,418,0,418]);
  const pSheet=fs.readFileSync(path.join(root,'public/assets/players/P-03.webp'));
  assert.equal(pSheet.toString('ascii',0,4),'RIFF');assert.equal(pSheet.toString('ascii',8,12),'WEBP');assert.equal(pSheet.readUInt32LE(4)+8,pSheet.length);assert.ok(pSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(pSheet).digest('hex'),'2b4908900e10c147c5cc19498da47d37b7ece3c8f3b3088a0a527893695b8ac9');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-P-'+i],[0,0,418,0,418,418,0,418]);
  const qSheet=fs.readFileSync(path.join(root,'public/assets/players/Q-03.webp'));
  assert.equal(qSheet.toString('ascii',0,4),'RIFF');assert.equal(qSheet.toString('ascii',8,12),'WEBP');assert.equal(qSheet.readUInt32LE(4)+8,qSheet.length);assert.ok(qSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(qSheet).digest('hex'),'1a919596972edf9c670cdc436c2df0ac32e364b5a2925de3c692cd7b29423e28');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-Q-'+i],[0,0,418,0,418,418,0,418]);
  const rSheet=fs.readFileSync(path.join(root,'public/assets/players/R-03.webp'));
  assert.equal(rSheet.toString('ascii',0,4),'RIFF');assert.equal(rSheet.toString('ascii',8,12),'WEBP');assert.equal(rSheet.readUInt32LE(4)+8,rSheet.length);assert.ok(rSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(rSheet).digest('hex'),'f9b3b655f806bf5a371b55b1c83eb93fbb95bfe224b97d90a755bbb406cb719b');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-R-'+i],[0,0,418,0,418,418,0,418]);
  const sSheet=fs.readFileSync(path.join(root,'public/assets/players/S-03.webp'));
  assert.equal(sSheet.toString('ascii',0,4),'RIFF');assert.equal(sSheet.toString('ascii',8,12),'WEBP');assert.equal(sSheet.readUInt32LE(4)+8,sSheet.length);assert.ok(sSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(sSheet).digest('hex'),'19ea0dcae36c5cf2a9eb8bc3c323ce0473c08ff9c14abd79851ba054fdaade08');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-S-'+i],[0,0,418,0,418,418,0,418]);
  const tSheet=fs.readFileSync(path.join(root,'public/assets/players/T-03.webp'));
  assert.equal(tSheet.toString('ascii',0,4),'RIFF');assert.equal(tSheet.toString('ascii',8,12),'WEBP');assert.equal(tSheet.readUInt32LE(4)+8,tSheet.length);assert.ok(tSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(tSheet).digest('hex'),'2c96613d7a9ceeeae51b728c5f626b29ca3f9c836a88def17ed7d3c8dc696f40');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG1-T-'+i],[0,0,418,0,418,418,0,418]);
  assert.equal(data[0].teams.length,20);assert.ok(data[0].teams.every(t=>t.players.length===27));assert.equal(data[0].teams.reduce((s,t)=>s+t.players.length,0),540);
  const eng2aSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/A-03.webp'));
  assert.equal(eng2aSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2aSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2aSheet.readUInt32LE(4)+8,eng2aSheet.length);assert.ok(eng2aSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2aSheet).digest('hex'),'1a35e99e782b6b3081ea6fea456a1a3cdce2bb600a5c49fcb8167fb45c648b13');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-A-'+i],[0,0,418,0,418,418,0,418]);
  const eng2bSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/B-03.webp'));
  assert.equal(eng2bSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2bSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2bSheet.readUInt32LE(4)+8,eng2bSheet.length);assert.ok(eng2bSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2bSheet).digest('hex'),'dec958695e7ceb80da537e9f8a9c6615699c7889b4d6f1217916dbe20d4ef4d5');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-B-'+i],[0,0,418,0,418,418,0,418]);
  const eng2cSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/C-03.webp'));
  assert.equal(eng2cSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2cSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2cSheet.readUInt32LE(4)+8,eng2cSheet.length);assert.ok(eng2cSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2cSheet).digest('hex'),'bdd9eaeaaa4d923b47067b0072f2b0f3cdc1551a16d98cc3c476008e777658c6');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-C-'+i],[0,0,418,0,418,418,0,418]);
  const eng2dSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/D-03.webp'));
  assert.equal(eng2dSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2dSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2dSheet.readUInt32LE(4)+8,eng2dSheet.length);assert.ok(eng2dSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2dSheet).digest('hex'),'1e2a558b92b9785daec7da16fe62d3d873215901506503399a1397b07ae96608');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-D-'+i],[0,0,418,0,418,418,0,418]);
  const eng2eSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/E-03.webp'));
  assert.equal(eng2eSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2eSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2eSheet.readUInt32LE(4)+8,eng2eSheet.length);assert.ok(eng2eSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2eSheet).digest('hex'),'cb744ecc5e3c7dd2ed147181bff767c088d1dd5fdacfca624cb062a3c568a6b0');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-E-'+i],[0,0,418,0,418,418,0,418]);
  const franceA=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-A');
  assert.equal(franceA.players.length,27);assert.equal(franceA.portraitSheets.length,3);
  for(const meta of franceA.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceA.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2fSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/F-03.webp'));
  assert.equal(eng2fSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2fSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2fSheet.readUInt32LE(4)+8,eng2fSheet.length);assert.ok(eng2fSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2fSheet).digest('hex'),'cf07b64e04cee85f35fe4f3579daade331d4c795b7bf512886a40b4e4bc78fbd');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-F-'+i],[0,0,418,0,418,418,0,418]);
  const franceB=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-B');
  assert.equal(franceB.players.length,27);assert.equal(franceB.portraitSheets.length,3);
  for(const meta of franceB.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceB.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceB.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(run('portrait(playerById.get('+JSON.stringify(p.id)+'))').includes('?v='+p.portrait.assetVersion));
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2gSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/G-03.webp'));
  assert.equal(eng2gSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2gSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2gSheet.readUInt32LE(4)+8,eng2gSheet.length);assert.ok(eng2gSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2gSheet).digest('hex'),'eaad3959d2bfd9bd05452c599aa59470021ff22a587a31a5151fc1c029873f16');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-G-'+i],[0,0,418,0,418,418,0,418]);
  const eng2hSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/H-03.webp'));
  assert.equal(eng2hSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2hSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2hSheet.readUInt32LE(4)+8,eng2hSheet.length);assert.ok(eng2hSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2hSheet).digest('hex'),'e6a96f4dfb68e52e774c34b5c8160ff1ddb328e1d0a9537ad9001e16c470e0dc');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-H-'+i],[0,0,418,0,418,418,0,418]);
  const eng2iSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/I-03.webp'));
  assert.equal(eng2iSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2iSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2iSheet.readUInt32LE(4)+8,eng2iSheet.length);assert.ok(eng2iSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2iSheet).digest('hex'),'4e7bb6898368c122c22b12f245affa4c742292488973ac033a4dc5163501d471');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-I-'+i],[0,0,418,0,418,418,0,418]);
  const franceC=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-C');
  assert.equal(franceC.players.length,27);assert.equal(franceC.portraitSheets.length,3);
  for(const meta of franceC.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceC.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceC.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2jSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/J-03.webp'));
  assert.equal(eng2jSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2jSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2jSheet.readUInt32LE(4)+8,eng2jSheet.length);assert.ok(eng2jSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2jSheet).digest('hex'),'0c3243b16c0adbb54446f93c7a17755ba854170ca1e7efe4d46f512b9210d9d0');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-J-'+i],[0,0,418,0,418,418,0,418]);
  const eng2kSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/K-03.webp'));
  assert.equal(eng2kSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2kSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2kSheet.readUInt32LE(4)+8,eng2kSheet.length);assert.ok(eng2kSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2kSheet).digest('hex'),'70491b96ebb065b27a98aaad8e2516be2578d205785e097467b306a0d93521ab');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-K-'+i],[0,0,418,0,418,418,0,418]);
  const franceD=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-D');
  assert.equal(franceD.players.length,27);assert.equal(franceD.portraitSheets.length,3);
  for(const meta of franceD.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceD.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceD.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2lSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/L-03.webp'));
  assert.equal(eng2lSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2lSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2lSheet.readUInt32LE(4)+8,eng2lSheet.length);assert.ok(eng2lSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2lSheet).digest('hex'),'5204bb027cd374b1a506c121ddb52e4d1b52a614395a98fc03d68805b76544fd');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-L-'+i],[0,0,418,0,418,418,0,418]);
  const eng2mSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/M-03.webp'));
  assert.equal(eng2mSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2mSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2mSheet.readUInt32LE(4)+8,eng2mSheet.length);assert.ok(eng2mSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2mSheet).digest('hex'),'6d37f3bed8b39293cf0fdd5019ab4794451d0bd89cbd72cee2fcdfb85af768b8');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-M-'+i],[0,0,418,0,418,418,0,418]);
  const franceE=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-E');
  assert.equal(franceE.players.length,27);assert.equal(franceE.portraitSheets.length,3);
  for(const meta of franceE.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceE.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceE.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2nSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/N-03.webp'));
  assert.equal(eng2nSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2nSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2nSheet.readUInt32LE(4)+8,eng2nSheet.length);assert.ok(eng2nSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2nSheet).digest('hex'),'18518388444123a8c6e18f5dba3ed496772ee64cee2268174285a95ade788ce4');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-N-'+i],[0,0,418,0,418,418,0,418]);
  const franceF=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-F');
  assert.equal(franceF.players.length,27);assert.equal(franceF.portraitSheets.length,3);
  for(const meta of franceF.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceF.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceF.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2oSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/O-03.webp'));
  assert.equal(eng2oSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2oSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2oSheet.readUInt32LE(4)+8,eng2oSheet.length);assert.ok(eng2oSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2oSheet).digest('hex'),'e97a1d479f9c0dbf5a0ef6d35352f1ef3eac9b57993eeb7b6e03319050d5cc4f');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-O-'+i],[0,0,418,0,418,418,0,418]);
  const franceG=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-G');
  assert.equal(franceG.players.length,27);assert.equal(franceG.portraitSheets.length,3);
  for(const meta of franceG.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceG.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceG.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const franceH=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-H');
  assert.equal(franceH.players.length,27);assert.equal(franceH.portraitSheets.length,3);
  for(const meta of franceH.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceH.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceH.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const franceI=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-I');
  assert.equal(franceI.players.length,27);assert.equal(franceI.portraitSheets.length,3);
  for(const meta of franceI.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceI.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceI.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const franceJ=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-J');
  assert.equal(franceJ.players.length,27);assert.equal(franceJ.portraitSheets.length,3);
  for(const meta of franceJ.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceJ.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceJ.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2pSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/P-03.webp'));
  assert.equal(eng2pSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2pSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2pSheet.readUInt32LE(4)+8,eng2pSheet.length);assert.ok(eng2pSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2pSheet).digest('hex'),'2aa78e44fff306767da55f4894d1ef173f51a0a1d93f394cfd6765b0381ff5f8');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-P-'+i],[0,0,418,0,418,418,0,418]);
  const franceK=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-K');
  assert.equal(franceK.players.length,27);assert.equal(franceK.portraitSheets.length,3);
  for(const meta of franceK.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceK.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceK.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2qSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/Q-03.webp'));
  assert.equal(eng2qSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2qSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2qSheet.readUInt32LE(4)+8,eng2qSheet.length);assert.ok(eng2qSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2qSheet).digest('hex'),'743fd9e7730ea6bf0cfa96701cef9e2e2064fc71fffb6100fb8801a33fe6b829');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-Q-'+i],[0,0,418,0,418,418,0,418]);
  const franceL=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-L');
  assert.equal(franceL.players.length,27);assert.equal(franceL.portraitSheets.length,3);
  for(const meta of franceL.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceL.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceL.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2rSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/R-03.webp'));
  assert.equal(eng2rSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2rSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2rSheet.readUInt32LE(4)+8,eng2rSheet.length);assert.ok(eng2rSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2rSheet).digest('hex'),'dc117f985eeb48bdd311d72df52de585ed9ea53f55e8b1e793220c0f092eb5a7');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-R-'+i],[0,0,418,0,418,418,0,418]);
  const franceM=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-M');
  assert.equal(franceM.players.length,27);assert.equal(franceM.portraitSheets.length,3);
  for(const meta of franceM.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceM.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceM.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2sSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/S-03.webp'));
  assert.equal(eng2sSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2sSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2sSheet.readUInt32LE(4)+8,eng2sSheet.length);assert.ok(eng2sSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2sSheet).digest('hex'),'798c3994c813984180d240b507ace06895340682079613ccc83acbe27a67d5dd');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-S-'+i],[0,0,418,0,418,418,0,418]);
  const eng2tSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/T-03.webp'));
  assert.equal(eng2tSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2tSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2tSheet.readUInt32LE(4)+8,eng2tSheet.length);assert.ok(eng2tSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2tSheet).digest('hex'),'1c7bb00298a39f349d110502ff89972c8928d640c239cef898458b5e43cc0bc6');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-T-'+i],[0,0,418,0,418,418,0,418]);
  const franceN=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-N');
  assert.equal(franceN.players.length,27);assert.equal(franceN.portraitSheets.length,3);
  for(const meta of franceN.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceN.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceN.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2uSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/U-03.webp'));
  assert.equal(eng2uSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2uSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2uSheet.readUInt32LE(4)+8,eng2uSheet.length);assert.ok(eng2uSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2uSheet).digest('hex'),'1d9d6ad59cbc4c0bad142015d554d96583326a43c206da2b324650f1d256ad06');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-U-'+i],[0,0,418,0,418,418,0,418]);
  const franceO=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-O');
  assert.equal(franceO.players.length,27);assert.equal(franceO.portraitSheets.length,3);
  for(const meta of franceO.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceO.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceO.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2vSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/V-03.webp'));
  assert.equal(eng2vSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2vSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2vSheet.readUInt32LE(4)+8,eng2vSheet.length);assert.ok(eng2vSheet[20]&0x10);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2vSheet).digest('hex'),'7e78d7b777a57433e8fd5b39b21e53b80b733fbdd2e3fc45995015e568b3bc2e');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-V-'+i],[0,0,418,0,418,418,0,418]);
  const franceP=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-P');
  assert.equal(franceP.players.length,27);assert.equal(franceP.portraitSheets.length,3);
  for(const meta of franceP.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceP.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceP.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2wSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/W-03.webp'));
  assert.equal(eng2wSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2wSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2wSheet.readUInt32LE(4)+8,eng2wSheet.length);assert.ok(eng2wSheet[20]&0x10);
  assert.equal(eng2wSheet.readUIntLE(24,3)+1,1254);assert.equal(eng2wSheet.readUIntLE(27,3)+1,1254);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2wSheet).digest('hex'),'219bec4fc7ea45b82ad1aeef4c65c5bd89c1953b889a6089b5517a26d6da801b');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-W-'+i],[0,0,418,0,418,418,0,418]);
  const franceQ=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-Q');
  assert.equal(franceQ.players.length,27);assert.equal(franceQ.portraitSheets.length,3);
  for(const meta of franceQ.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceQ.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceQ.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const eng2xSheet=fs.readFileSync(path.join(root,'public/assets/players/eng2/X-03.webp'));
  assert.equal(eng2xSheet.toString('ascii',0,4),'RIFF');assert.equal(eng2xSheet.toString('ascii',8,12),'WEBP');assert.equal(eng2xSheet.readUInt32LE(4)+8,eng2xSheet.length);assert.ok(eng2xSheet[20]&0x10);
  assert.equal(eng2xSheet.readUIntLE(24,3)+1,1254);assert.equal(eng2xSheet.readUIntLE(27,3)+1,1254);
  assert.equal(require('node:crypto').createHash('sha256').update(eng2xSheet).digest('hex'),'97190bc10c81bfb2555dd6a241f0e0ae015f1cc72805620e52a88ce6b32b2d6d');
  for(let i=19;i<=27;i++)assert.deepEqual(audit.clips['ENG2-X-'+i],[0,0,418,0,418,418,0,418]);
  const franceR=data.find(d=>d.league.id==='FRA1').teams.find(t=>t.id==='FRA1-R');
  assert.equal(franceR.players.length,27);assert.equal(franceR.portraitSheets.length,3);
  for(const meta of franceR.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of franceR.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,franceR.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2A=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-A');
  assert.equal(france2A.players.length,27);assert.equal(france2A.portraitSheets.length,3);
  for(const meta of france2A.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2A.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2A.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  for(const id of ['FRA1','FRA2','ENG3']){const complete=data.find(d=>d.league.id===id);assert.equal(complete.teams.length,18);assert.equal(complete.league.rosterProgress.clubsWithPlayers,18);assert.equal(complete.league.rosterProgress.playersRegistered,486);assert.equal(complete.league.rosterProgress.portraitSheets,54);assert.equal(complete.league.crestProgress.clubsWithCrests,18);for(const club of complete.teams){assert.equal(club.players.length,27);assert.equal(club.players.filter(p=>p.position==='GK').length,3);assert.ok(club.crest&&fs.existsSync(path.join(root,club.crest.primaryPath))&&fs.existsSync(path.join(root,club.crest.reversePath)));}}
  const france2R=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-R');
  assert.equal(france2R.players.length,27);assert.equal(france2R.portraitSheets.length,3);
  for(const meta of france2R.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2R.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2R.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  assert.equal(france2R.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(france2R.players.map(p=>p.name)).size,27);
  for(const p of france2R.players){assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=31);assert.ok(p.nameKo&&p.nationality&&p.nationality!=='South Korea');}
  const france2Q=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-Q');
  assert.equal(france2Q.players.length,27);assert.equal(france2Q.portraitSheets.length,3);
  for(const meta of france2Q.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2Q.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2Q.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  assert.equal(france2Q.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(france2Q.players.map(p=>p.name)).size,27);
  for(const p of france2Q.players){assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=31);assert.ok(p.nameKo&&p.nationality&&p.nationality!=='South Korea');}
  const france2P=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-P');
  assert.equal(france2P.players.length,27);assert.equal(france2P.portraitSheets.length,3);
  for(const meta of france2P.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2P.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2P.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  assert.equal(france2P.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(france2P.players.map(p=>p.name)).size,27);
  for(const p of france2P.players){assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=31);assert.ok(p.nameKo&&p.nationality&&p.nationality!=='South Korea');}
  const france2O=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-O');
  assert.equal(france2O.players.length,27);assert.equal(france2O.portraitSheets.length,3);
  for(const meta of france2O.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2O.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2O.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],p.id==='FRA2-O-22'?[0,0,396,0,396,418,0,418]:[0,0,418,0,418,418,0,418]);
  }
  assert.equal(france2O.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(france2O.players.map(p=>p.name)).size,27);
  for(const p of france2O.players){assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=31);assert.ok(p.nameKo&&p.nationality&&p.nationality!=='South Korea');}
  const france2N=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-N');
  assert.equal(france2N.players.length,27);assert.equal(france2N.portraitSheets.length,3);
  for(const meta of france2N.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2N.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2N.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],['FRA2-N-11','FRA2-N-17'].includes(p.id)?[36,0,418,0,418,418,36,418]:[0,0,418,0,418,418,0,418]);
  }
  assert.equal(france2N.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(france2N.players.map(p=>p.name)).size,27);
  for(const p of france2N.players){assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=31);assert.ok(p.nameKo&&p.nationality&&p.nationality!=='South Korea');}
  const france2M=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-M');
  assert.equal(france2M.players.length,27);assert.equal(france2M.portraitSheets.length,3);
  for(const meta of france2M.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2M.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2M.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],p.id==='FRA2-M-12'?[24,0,418,0,418,418,24,418]:[0,0,418,0,418,418,0,418]);
  }
  assert.equal(france2M.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(france2M.players.map(p=>p.name)).size,27);
  for(const p of france2M.players){assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=31);assert.ok(p.nameKo&&p.nationality&&p.nationality!=='South Korea');}
  const france2L=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-L');
  assert.equal(france2L.players.length,27);assert.equal(france2L.portraitSheets.length,3);
  for(const meta of france2L.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2L.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2L.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  assert.equal(france2L.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(france2L.players.map(p=>p.name)).size,27);
  for(const p of france2L.players){assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=31);assert.ok(p.nameKo&&p.nationality&&p.nationality!=='South Korea');}
  const france2K=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-K');
  assert.equal(france2K.players.length,27);assert.equal(france2K.portraitSheets.length,3);
  for(const meta of france2K.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2K.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2K.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],p.id==='FRA2-K-23'?[24,0,418,0,418,418,24,418]:[0,0,418,0,418,418,0,418]);
  }
  assert.equal(france2K.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(france2K.players.map(p=>p.name)).size,27);
  for(const p of france2K.players){assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=31);assert.ok(p.nameKo&&p.nationality&&p.nationality!=='South Korea');}
  const france2J=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-J');
  assert.equal(france2J.players.length,27);assert.equal(france2J.portraitSheets.length,3);
  for(const meta of france2J.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2J.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2J.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2I=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-I');
  assert.equal(france2I.players.length,27);assert.equal(france2I.portraitSheets.length,3);
  for(const meta of france2I.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2I.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2I.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2H=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-H');
  assert.equal(france2H.players.length,27);assert.equal(france2H.portraitSheets.length,3);
  for(const meta of france2H.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2H.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2H.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2G=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-G');
  assert.equal(france2G.players.length,27);assert.equal(france2G.portraitSheets.length,3);
  for(const meta of france2G.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2G.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2G.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2F=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-F');
  assert.equal(france2F.players.length,27);assert.equal(france2F.portraitSheets.length,3);
  for(const meta of france2F.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2F.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2F.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2E=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-E');
  assert.equal(france2E.players.length,27);assert.equal(france2E.portraitSheets.length,3);
  for(const meta of france2E.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2E.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2E.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2D=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-D');
  assert.equal(france2D.players.length,27);assert.equal(france2D.portraitSheets.length,3);
  for(const meta of france2D.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2D.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2D.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2C=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-C');
  assert.equal(france2C.players.length,27);assert.equal(france2C.portraitSheets.length,3);
  for(const meta of france2C.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2C.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2C.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const france2B=data.find(d=>d.league.id==='FRA2').teams.find(t=>t.id==='FRA2-B');
  assert.equal(france2B.players.length,27);assert.equal(france2B.portraitSheets.length,3);
  for(const meta of france2B.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);
    assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of france2B.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);
    assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));
    assert.equal(p.portrait.assetVersion,france2B.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));
    assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const ashbourne=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-A');
  assert.equal(ashbourne.players.length,27);assert.equal(ashbourne.portraitSheets.length,3);
  for(const meta of ashbourne.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of ashbourne.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,ashbourne.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const blackmoor=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-B');
  assert.equal(blackmoor.players.length,27);assert.equal(blackmoor.portraitSheets.length,3);
  for(const meta of blackmoor.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of blackmoor.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,blackmoor.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const castlewick=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-C');
  assert.equal(castlewick.players.length,27);assert.equal(castlewick.portraitSheets.length,3);
  for(const meta of castlewick.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of castlewick.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,castlewick.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');
    assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const dunmere=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-D');
  assert.equal(dunmere.players.length,27);assert.equal(dunmere.portraitSheets.length,3);
  for(const meta of dunmere.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of dunmere.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,dunmere.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  for(const leagueId of ['ENG3','ENG4']){
    const division=data.find(d=>d.league.id===leagueId);
    assert.equal(division.teams.length,18);assert.equal(division.league.teamCount,18);
    assert.deepEqual(division.teams.map(t=>t.id),Array.from({length:18},(_,i)=>leagueId+'-'+String.fromCharCode(65+i)));
    assert.equal(division.league.competitionPlan.rounds,34);assert.equal(division.league.competitionPlan.fixturesPerSeason,306);
    assert.equal(division.league.plannedPlayerCount,486);assert.equal(division.league.plannedPortraitSheets,54);
  }
  const elmstead=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-E');
  assert.equal(elmstead.players.length,27);assert.equal(elmstead.portraitSheets.length,3);
  for(const meta of elmstead.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of elmstead.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,elmstead.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const fairmont=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-F');
  assert.equal(fairmont.players.length,27);assert.equal(fairmont.portraitSheets.length,3);
  for(const meta of fairmont.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of fairmont.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,fairmont.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const grimswell=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-G');
  assert.equal(grimswell.players.length,27);assert.equal(grimswell.portraitSheets.length,3);
  for(const meta of grimswell.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of grimswell.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,grimswell.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const haverstone=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-H');
  assert.equal(haverstone.players.length,27);assert.equal(haverstone.portraitSheets.length,3);
  for(const meta of haverstone.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of haverstone.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,haverstone.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const ivybridge=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-I');
  assert.equal(ivybridge.players.length,27);assert.equal(ivybridge.portraitSheets.length,3);
  assert.equal(new Set(ivybridge.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of ivybridge.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of ivybridge.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,ivybridge.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const jasperton=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-J');
  assert.equal(jasperton.players.length,27);assert.equal(jasperton.portraitSheets.length,3);
  assert.equal(new Set(jasperton.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of jasperton.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of jasperton.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,jasperton.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const keldwick=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-K');
  assert.equal(keldwick.players.length,27);assert.equal(keldwick.portraitSheets.length,3);
  assert.equal(new Set(keldwick.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of keldwick.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  for(const [i,p] of keldwick.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.assetVersion,keldwick.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],[0,0,418,0,418,418,0,418]);
  }
  const longmere=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-L');
  assert.equal(longmere.players.length,27);assert.equal(longmere.portraitSheets.length,3);
  assert.equal(new Set(longmere.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of longmere.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const longmereClips={"ENG3-L-02":[6,0,418,0,418,418,6,418],"ENG3-L-08":[12,0,418,0,418,418,12,418],"ENG3-L-20":[27,0,418,0,418,418,27,418],"ENG3-L-24":[26,0,418,0,418,418,26,418],"ENG3-L-26":[0,0,403,0,403,418,0,418]};
  for(const [i,p] of longmere.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,longmere.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],longmereClips[p.id]||[0,0,418,0,418,418,0,418]);
  }
  const marshfield=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-M');
  assert.equal(marshfield.players.length,27);assert.equal(marshfield.portraitSheets.length,3);
  assert.equal(new Set(marshfield.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of marshfield.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const marshfieldClips={"ENG3-M-02":[8,0,418,0,418,418,8,418],"ENG3-M-09":[7,0,418,0,418,418,7,418],"ENG3-M-20":[19,0,418,0,418,418,19,418],"ENG3-M-26":[0,0,410,0,410,418,0,418]};
  for(const [i,p] of marshfield.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,marshfield.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],marshfieldClips[p.id]||[0,0,418,0,418,418,0,418]);
  }
  const northvale=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-N');
  assert.equal(northvale.players.length,27);assert.equal(northvale.portraitSheets.length,3);
  assert.equal(new Set(northvale.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of northvale.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const northvaleClips={"ENG3-N-18":[16,0,418,0,418,418,16,418]};
  for(const [i,p] of northvale.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,northvale.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],northvaleClips[p.id]||[0,0,418,0,418,418,0,418]);assert.equal(context.FORZAPlayerProfiles.ageAt(p.birthDate,'2026-12-23'),p.age);
  }
  const oldhaven=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-O');
  assert.equal(oldhaven.players.length,27);assert.equal(oldhaven.portraitSheets.length,3);
  assert.equal(new Set(oldhaven.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of oldhaven.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const oldhavenClips={"ENG3-O-22":[0,0,409,0,409,418,0,418],"ENG3-O-25":[0,0,410,0,410,418,0,418]};
  for(const [i,p] of oldhaven.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,oldhaven.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],oldhavenClips[p.id]||[0,0,418,0,418,418,0,418]);assert.equal(context.FORZAPlayerProfiles.ageAt(p.birthDate,'2026-12-23'),p.age);
  }
  const pennington=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-P');
  assert.equal(pennington.players.length,27);assert.equal(pennington.portraitSheets.length,3);
  assert.equal(new Set(pennington.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of pennington.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const penningtonClips={"ENG3-P-04":[0,0,411,0,411,418,0,418],"ENG3-P-07":[0,0,405,0,405,418,0,418],"ENG3-P-13":[0,0,418,0,418,187,390,187,390,260,418,270,418,418,0,418],"ENG3-P-16":[0,0,418,0,418,304,400,338,400,418,0,418],"ENG3-P-20":[20,0,418,0,418,418,20,418],"ENG3-P-22":[0,0,409,0,409,418,0,418],"ENG3-P-26":[0,0,410,0,410,418,0,418]},penningtonOffsets={"ENG3-P-25":-8,"ENG3-P-26":-8,"ENG3-P-27":-8};
  for(const [i,p] of pennington.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,pennington.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],penningtonClips[p.id]||[0,0,418,0,418,418,0,418]);assert.equal(audit.offsetY[p.id]||0,penningtonOffsets[p.id]||0);assert.equal(context.FORZAPlayerProfiles.ageAt(p.birthDate,'2026-12-23'),p.age);
  }
  const quarryfield=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-Q');
  assert.equal(quarryfield.players.length,27);assert.equal(quarryfield.portraitSheets.length,3);
  assert.equal(new Set(quarryfield.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of quarryfield.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const quarryfieldClips={"ENG3-Q-11":[18,0,418,0,418,418,18,418],"ENG3-Q-13":[0,0,399,0,399,418,0,418],"ENG3-Q-15":[20,0,418,0,418,418,20,418],"ENG3-Q-20":[5,0,418,0,418,418,5,418]},quarryfieldOffsets={};
  for(const [i,p] of quarryfield.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,quarryfield.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],quarryfieldClips[p.id]||[0,0,418,0,418,418,0,418]);assert.equal(audit.offsetY[p.id]||0,quarryfieldOffsets[p.id]||0);assert.equal(context.FORZAPlayerProfiles.ageAt(p.birthDate,'2026-12-23'),p.age);
  }
  const ravensbrook=data.find(d=>d.league.id==='ENG3').teams.find(t=>t.id==='ENG3-R');
  assert.equal(ravensbrook.players.length,27);assert.equal(ravensbrook.portraitSheets.length,3);
  assert.equal(new Set(ravensbrook.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of ravensbrook.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const ravensbrookClips={"ENG3-R-11":[7,0,418,0,418,418,7,418],"ENG3-R-20":[0,0,418,0,418,418,28,418,28,325,0,325]},ravensbrookOffsets={};
  for(const [i,p] of ravensbrook.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,ravensbrook.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],ravensbrookClips[p.id]||[0,0,418,0,418,418,0,418]);assert.equal(audit.offsetY[p.id]||0,ravensbrookOffsets[p.id]||0);assert.equal(context.FORZAPlayerProfiles.ageAt(p.birthDate,'2026-12-23'),p.age);
  }
  const eng4=data.find(d=>d.league.id==='ENG4'),amberleigh=eng4.teams.find(t=>t.id==='ENG4-A');
  const ready4=eng4.teams.filter(t=>t.players.length===27);
  assert.equal(eng4.league.rosterProgress.clubsWithPlayers,ready4.length);assert.equal(eng4.league.rosterProgress.playersRegistered,ready4.length*27);assert.equal(eng4.league.rosterProgress.portraitSheets,ready4.length*3);assert.equal(eng4.league.crestProgress.clubsWithCrests,ready4.length);
  assert.equal(amberleigh.players.length,27);assert.equal(amberleigh.portraitSheets.length,3);assert.equal(amberleigh.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(amberleigh.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of amberleigh.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const amberleighClips={"ENG4-A-22":[0,0,401,0,401,418,0,418]},amberleighOffsets={};
  for(const [i,p] of amberleigh.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,amberleigh.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],amberleighClips[p.id]||[0,0,418,0,418,418,0,418]);assert.equal(audit.offsetY[p.id]||0,amberleighOffsets[p.id]||0);assert.equal(context.FORZAPlayerProfiles.ageAt(p.birthDate,'2026-12-23'),p.age);
  }
  const briarford=data.find(d=>d.league.id==='ENG4').teams.find(t=>t.id==='ENG4-B');
  assert.equal(briarford.players.length,27);assert.equal(briarford.portraitSheets.length,3);assert.equal(briarford.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(briarford.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of briarford.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const briarfordClips={"ENG4-B-02":[17,0,418,0,418,418,17,418],"ENG4-B-20":[17,0,418,0,418,418,17,418]},briarfordOffsets={};
  for(const [i,p] of briarford.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,briarford.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],briarfordClips[p.id]||[0,0,418,0,418,418,0,418]);assert.equal(audit.offsetY[p.id]||0,briarfordOffsets[p.id]||0);assert.equal(context.FORZAPlayerProfiles.ageAt(p.birthDate,'2026-12-23'),p.age);
  }
  const cedarbrook=data.find(d=>d.league.id==='ENG4').teams.find(t=>t.id==='ENG4-C');
  assert.equal(cedarbrook.players.length,27);assert.equal(cedarbrook.portraitSheets.length,3);assert.equal(cedarbrook.players.filter(p=>p.position==='GK').length,3);
  assert.equal(new Set(cedarbrook.players.map(p=>p.shirtNumber)).size,27);
  for(const meta of cedarbrook.portraitSheets){
    const sheet=fs.readFileSync(path.join(root,meta.path));
    assert.equal(sheet.toString('ascii',0,4),'RIFF');assert.equal(sheet.toString('ascii',8,12),'WEBP');assert.equal(sheet.readUInt32LE(4)+8,sheet.length);assert.equal(sheet.toString('ascii',12,16),'VP8X');assert.ok(sheet[20]&0x10);
    assert.equal(sheet.readUIntLE(24,3)+1,1254);assert.equal(sheet.readUIntLE(27,3)+1,1254);assert.equal(sheet.length,meta.bytes);assert.equal(require('node:crypto').createHash('sha256').update(sheet).digest('hex'),meta.sha256);
  }
  const cedarbrookClips={"ENG4-C-02":[17,0,418,0,418,418,17,418],"ENG4-C-06":[9,0,418,0,418,418,9,418],"ENG4-C-08":[8,0,418,0,418,418,8,418],"ENG4-C-20":[17,0,418,0,418,418,17,418]},cedarbrookOffsets={};
  for(const [i,p] of cedarbrook.players.entries()){
    assert.equal(p.portrait.sheet,Math.floor(i/9)+1);assert.equal(p.portrait.index,i%9);assert.equal(p.portrait.column,i%3);assert.equal(p.portrait.row,Math.floor(i%9/3));assert.equal(p.portrait.assetVersion,cedarbrook.portraitSheets[p.portrait.sheet-1].sha256.slice(0,12));assert.ok(p.nationality && p.nationality !== 'South Korea');assert.ok(Number.isInteger(p.age)&&p.age>=19&&p.age<=32);assert.deepEqual(audit.clips[p.id],cedarbrookClips[p.id]||[0,0,418,0,418,418,0,418]);assert.equal(audit.offsetY[p.id]||0,cedarbrookOffsets[p.id]||0);assert.equal(context.FORZAPlayerProfiles.ageAt(p.birthDate,'2026-12-23'),p.age);
  }
  assert.ok(fs.readFileSync(path.join(root,'styles.css'),'utf8').includes('mask-composite:intersect'));
  // Verify all pages, including the short last page and each club's actual accent.
  const clubPages=Math.ceil(clubTotal/36),seenClubs=[];
  for(let page=1;page<=clubPages;page++){
    run('state.clubPage='+page+';clubResults()');
    assert.ok(get('club-pagination').innerHTML.includes(page+' / '+clubPages));
    const grid=get('club-grid').innerHTML;
    const cards=[...grid.matchAll(/class="club-card" href="#club\/([^"]+)" style="--club-accent:([^"]+)"/g)];
    assert.equal(cards.length,Math.min(36,clubTotal-(page-1)*36));
    for(const [,id,accent] of cards)seenClubs.push(id+':'+accent);
  }
  assert.deepEqual(seenClubs.sort(),data.flatMap(d=>d.teams.map(t=>t.id+':'+t.primaryColor)).sort());
  run('state.league="ENG2";renderClubs()');assert.equal(count('club-grid','class="club-card"'),24);
  run('state.clubSearch="Wearhaven";clubResults()');assert.equal(count('club-grid','class="club-card"'),1);
  // Direct detail renders bypass the route that normally awaits the atlas masks.
  await run('ensurePortraitAudit()');
  for(const d of data)for(const t of d.teams){
    if(!t.players.length){run('renderClub('+JSON.stringify(t.id)+')');assert.ok(get('app').innerHTML.includes('선수단 제작 예정'),t.id);assert.equal(count('app','class="player-card"'),0,t.id);continue;}
    assert.equal(t.players.length,27,t.id);
    assert.equal(new Set(t.players.map(p=>p.shirtNumber)).size,t.players.length);assert.equal(t.startingXI.length,11);assert.equal(new Set(t.startingXI).size,11);
    for(const a of [t.crest.primaryPath,t.crest.reversePath,...t.players.map(p=>p.portrait.path)])assert.match(a,/^public\/assets\//);
    run('renderClub('+JSON.stringify(t.id)+')');
    assert.equal(count('app','class="pitch-node"'),11,t.id);assert.equal(count('app','class="player-card"'),t.players.length,t.id);assert.equal(count('app','--seam-top:'),t.players.length+11,t.id);
    assert.ok(t.players.every(p=>/[가-힣]/.test(p.nameKo)),t.id);
    // Lineup and cards share the same atlas masks and whole-cell seam guards.
    const traced=t.players.filter(p=>audit.clips[p.id].join(',')!=='0,0,418,0,418,418,0,418');
    assert.equal(count('app','clip-path:polygon'),traced.length+traced.filter(p=>t.startingXI.includes(p.id)).length,t.id);
    for(const p of t.players){const pts=audit.clips[p.id];assert.ok(pts.length>=6&&pts.length%2===0&&pts.every(x=>x>=0&&x<=418),p.id);if(audit.offsetY[p.id])assert.ok(p.portrait.row>0,p.id);}
    for(const p of t.players)assert.ok(get('app').innerHTML.includes(p.nameKo),p.id);
    run('state.rosterView="table";renderClub('+JSON.stringify(t.id)+')');assert.equal(count('app','<tr>'),t.players.length+1,t.id);run('state.rosterView="cards"');
    for(const p of t.players){run('openPlayer('+JSON.stringify(p.id)+')');const enriched=context.FORZAPlayerProfiles.enrich(p,d.league.id);assert.equal(count('player-content','class="stat-row"'),Object.keys(enriched.stats).length,p.id);assert.ok(get('player-content').innerHTML.includes('지구력')&&get('player-content').innerHTML.includes('리더십'),p.id)}
  }
  run('state.league="all";renderLeagues()');assert.equal(count('app','<tr>'),clubTotal+data.length);for(const d of data)assert.ok(get('app').innerHTML.includes('<b>'+d.teams.reduce((n,t)=>n+t.players.length,0)+'</b><span>선수</span>'));
  const rules=[...get('app').innerHTML.matchAll(/<div class="rules">(.*?)<\/div>/g)].map(m=>[...m[1].matchAll(/<span[^>]*>(.*?)<\/span>/g)].map(part=>part[1]));
  assert.equal(rules.length,data.length);
  for(const [index,{league,teams}] of data.entries()){
    const expected=[];
    if(!league.id.endsWith('1'))expected.push('1–2위 자동 승격 · 3–4위 승격 플레이오프');
    if(!['ENG4','GER2','FRA2','ITA2'].includes(league.id)){
      const n=teams.length;
      expected.push((n-3)+'–'+(n-2)+'위 잔류 플레이오프 · '+(n-1)+'–'+n+'위 자동 강등');
    }
    assert.deepEqual(rules[index],expected,league.id);
  }
  run('renderPlayers()');assert.equal(get('player-count').textContent,rosterTotal.toLocaleString('ko-KR')+'명');assert.equal(count('player-results','class="player-card"'),36);
  run('state.playerView="table";playerResults()');assert.equal(count('player-results','<tr>'),37);
  run('state.playerView="cards";state.playerSearch="김준서";state.playerPage=1;playerResults()');assert.equal(get('player-count').textContent,'1명');assert.ok(get('player-results').innerHTML.includes('김준서'));assert.equal(run('playerById.get("ENG1-A-09").name'), 'Junseo Kim');
  run('state.playerSearch="";playerResults()');
  run('state.position="GK";playerResults()');assert.equal(get('player-count').textContent,data.flatMap(d=>d.teams).flatMap(t=>t.players).filter(p=>p.position==='GK').length+'명');
  run('state.playerPage=2;playerResults()');assert.ok(get('pagination').innerHTML.includes('2 / '+Math.ceil(data.flatMap(d=>d.teams).flatMap(t=>t.players).filter(p=>p.position==='GK').length/36)));
  for(const priority of ['all','PRIMARY']){
    const expected=data.flatMap(d=>d.rivalries).filter(r=>priority==='all'||r.priority===priority||r.type===priority);
    const pages=Math.ceil(expected.length/24),pairs=[];
    for(let page=1;page<=pages;page++){
      run('state.rivalPriority="'+priority+'";state.rivalPage='+page+';renderRivals()');
      assert.ok(get('rival-pagination').innerHTML.includes(page+' / '+pages));
      assert.equal(count('rival-results','class="rival-card"'),Math.min(24,expected.length-(page-1)*24));
      for(const [,card] of get('rival-results').innerHTML.matchAll(/<article class="rival-card">(.*?)<\/article>/gs)){
        pairs.push([...card.matchAll(/href="#club\/([^"]+)"/g)].map(m=>m[1]).join('|'));
      }
    }
    assert.deepEqual(pairs.sort(),expected.map(r=>r.teamIds.join('|')).sort(),priority);
  }
  console.log(`PASS: ${clubTotal} club cards and colors, ${rosterTotal} Korean player names and details, league filters, Korean search, card/list and goalkeeper pagination, ${rivalTotal} rivalries`);
},0);
