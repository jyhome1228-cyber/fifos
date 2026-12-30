const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const url=process.env.GER_QA_ORIGIN||'https://forzaeleven.com',proxy=process.env.GER_QA_PROXY, b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,...(proxy?{proxy:{server:proxy}}:{}),args:['--no-sandbox']});const report=[];
 try{for(const mobile of [false,true]){
  const page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,ignoreHTTPSErrors:!!proxy});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'/?germany34qa=1',{waitUntil:'domcontentloaded',timeout:120000});
  await page.getByRole('button',{name:'독일',exact:true}).click();
  const count=await page.locator('.filters select option').count();assert.equal(count,4);
  for(const n of [3,4]){
   await page.locator('.filters select').selectOption(String(n-1));await page.waitForFunction(n=>document.querySelector('#division-directory')?.href.endsWith('GER'+n),n);assert.equal(await page.locator('.clubs a').count(),10);
  }
  await page.goto(url+'/database/?germany34qa=1#clubs/GER3',{waitUntil:'domcontentloaded',timeout:120000});
  await page.locator('.club-card').first().waitFor({timeout:150000});
  const clubs={};const rosters={};
  for(const n of [3,4]){
   const id='GER'+n;
   await page.evaluate(id=>location.hash='#clubs/'+id,id);
   await page.waitForFunction(id=>document.querySelector('.club-card')?.getAttribute('href')?.startsWith('#club/'+id),id,{timeout:30000});
   clubs[id]=await page.locator('.club-card').count();assert.equal(clubs[id],16);
   await page.locator('.club-card[href="#club/'+id+'-A"]').click();
   await page.waitForFunction(id=>location.hash==='#club/'+id+'-A'&&document.querySelectorAll('#roster-results [data-player]').length===27,id,{timeout:40000});
   rosters[id]=await page.locator('#roster-results [data-player]').count();assert.equal(rosters[id],27);
   const p=page.locator('#roster-results [data-player]').first();await p.click();await page.locator('#player-detail-name').waitFor({timeout:30000});
   // Verify the exact player sheet request and the full profile/detail route.
   const asset=await page.evaluate(async id=>{const d=await (await fetch('/data/germany-division-'+id[3]+'.json')).json(),p=d.teams[0].players[0];const r=await fetch('/'+p.portrait.path);return {status:r.status,bytes:(await r.arrayBuffer()).byteLength,id:p.id}},id);assert.equal(asset.status,200);assert(asset.bytes>0);
   await page.evaluate(id=>location.hash='#clubs/'+id,id);await page.waitForFunction(id=>document.querySelector('.club-card')?.getAttribute('href')?.startsWith('#club/'+id),id,{timeout:30000});
  }
  assert.deepEqual(errors,[]);report.push({mobile,divisions:count,clubs,rosters,errors});console.log(JSON.stringify(report.at(-1)));await page.close();
 }
 }finally{await b.close();fs.writeFileSync('/tmp/ger-live-portal-results.json',JSON.stringify(report,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});
