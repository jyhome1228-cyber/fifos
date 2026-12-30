import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765',domain='https://forzaeleven.com';
const paths=['/','/notices/','/events/','/guide/','/updates/','/support/','/database/','/magazine/',...['leicester-2016','son-heung-min','guardiola-tactics','dortmund-yellow-wall','ajax-academy','milan-derby'].map(s=>'/magazine/'+s+'/')];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const local=u=>base+u.pathname+u.search;
const asURL=(v,path)=>new URL(v,domain+path);
const sameHost=u=>u.origin===domain;
function jpegSize(buf){
 assert.equal(buf.readUInt16BE(0),0xffd8,'JPEG signature');
 for(let offset=2;offset+8<buf.length;){
  if(buf[offset]!==0xff){offset++;continue}
  while(buf[offset]===0xff)offset++;
  const marker=buf[offset++];
  if(marker===0xd9||marker===0xda)break;
  if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  const len=buf.readUInt16BE(offset);
  assert.ok(len>=2,'JPEG marker length');
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker))return [buf.readUInt16BE(offset+5),buf.readUInt16BE(offset+3)];
  offset+=len;
 }
 throw Error('No JPEG dimensions');
}
try{
 const page=await browser.newPage(),sources={};
 for(const path of [...paths,'/game/','/404.html']){
  const r=await page.request.get(base+path);assert.ok(r.ok(),path);sources[path]=await r.text();
 }
 // Keep old bookmarks working after the magazine refresh. Inspect the
 // redirect document without sending a local test browser to production.
 for(const slug of ['first-season','reading-the-match','five-card-trade','world-of-rivalries','ashbourne-fc','callum-westerdale','formation-433','building-the-world']){
  const legacy=await page.request.get(base+'/magazine/'+slug+'/');
  assert.ok(legacy.ok(),slug);
  const route=await page.evaluate(source=>{
   const doc=new DOMParser().parseFromString(source,'text/html');
   return {url:doc.querySelector('[rel=canonical]')?.getAttribute('href'),
    refresh:doc.querySelector('meta[http-equiv=refresh]')?.content,
    robots:doc.querySelector('meta[name=robots]')?.content};
  },await legacy.text());
  assert.ok(route.robots?.includes('noindex'),slug);
  assert.equal(route.refresh,'0;url='+route.url,slug);
  assert.ok(paths.some(p=>p.startsWith('/magazine/')&&p!='/magazine/'&&domain+p===route.url),slug);
 }
 // Parse source HTML, not the JavaScript-rendered DOM: crawlers and link previews must get useful metadata.
 const parsed=await page.evaluate(sources=>Object.fromEntries(Object.entries(sources).map(([path,source])=>{
  const doc=new DOMParser().parseFromString(source,'text/html');
  const metas={};for(const el of doc.querySelectorAll('meta[name],meta[property]')){const key=el.getAttribute('name')||el.getAttribute('property');(metas[key]??=[]).push(el.getAttribute('content')||'')}
  const assets=[...doc.querySelectorAll('img[src],img[data-src],script[src],link[rel=stylesheet],link[rel=preload],link[rel=icon]')].flatMap(e=>['src','data-src','href','srcset','data-srcset'].flatMap(a=>{
   const val=e.getAttribute(a);return !val?[]:a.includes('srcset')?val.split(',').map(s=>s.trim().split(/\s+/)[0]):[val]
  }));
  return [path,{title:doc.title,lang:doc.documentElement.lang,h1:[...doc.querySelectorAll('h1')].map(e=>e.textContent.trim()),canon:[...doc.querySelectorAll('link[rel=canonical]')].map(e=>e.getAttribute('href')),metas,ids:[...doc.querySelectorAll('[id]')].map(e=>e.id),links:[...doc.querySelectorAll('a[href]')].map(e=>e.getAttribute('href')),launch:[...doc.querySelectorAll('a[data-game-launch]')].map(e=>[e.getAttribute('href'),e.getAttribute('target')]),schemas:[...doc.querySelectorAll('script[type="application/ld+json"]')].map(e=>JSON.parse(e.textContent)),assets}];
 })),sources);
 const titles=new Set(),descs=new Set(),assets=new Set(),share=new Map();
 let linkCount=0;
 function validateLink(href,path){
  const u=asURL(href,path);if(!sameHost(u))return;
  const record=parsed[u.pathname];
  assert.ok(record,JSON.stringify({path,href,reason:'unknown route'}));linkCount++;
  if(u.hash&&u.pathname==='/database/'&&!record.ids.includes(decodeURIComponent(u.hash.slice(1)))){
   assert.ok(/^#(?:clubs|players|leagues|rivals|club|player)(?:\/[^\s#]+)?$/.test(u.hash),href);
  }else if(u.hash){assert.ok(record.ids.includes(decodeURIComponent(u.hash.slice(1))),JSON.stringify({path,href,reason:'missing anchor'}));}
  if(u.searchParams.has('post'))assert.ok(record.ids.includes(u.searchParams.get('post')),JSON.stringify({path,href,reason:'unknown board post'}));
  if(u.searchParams.get('group')==='faq')assert.ok(record.ids.filter(id=>/^faq-\d+$/.test(id)).length>=5,href);
 }
 const keys=['description','robots','og:type','og:locale','og:site_name','og:url','og:title','og:description','og:image','og:image:type','og:image:width','og:image:height','og:image:alt','twitter:card','twitter:title','twitter:description','twitter:image','twitter:image:alt'];
 for(const path of paths){
  const d=parsed[path],m=d.metas;
  assert.equal(d.lang,'ko');assert.equal(d.h1.length,1,path);assert.deepEqual(d.canon,[domain+path]);assert.ok(d.title&&d.h1[0],path);
  for(const k of keys)assert.ok(m[k]?.length===1&&m[k][0].trim(),path+' '+k);
  assert.ok(!titles.has(d.title)&&!descs.has(m.description[0]),path+' duplicate title/description');titles.add(d.title);descs.add(m.description[0]);
  assert.ok(m.robots[0].includes('index')&&!m.robots[0].includes('noindex'));
  assert.equal(m['og:url'][0],domain+path);assert.equal(m['og:title'][0],d.title);assert.equal(m['og:description'][0],m.description[0]);
  assert.equal(m['twitter:title'][0],d.title);assert.equal(m['twitter:description'][0],m.description[0]);assert.equal(m['twitter:image'][0],m['og:image'][0]);
  assert.equal(m['twitter:card'][0],'summary_large_image');assert.equal(m['og:image:type'][0],'image/jpeg');const dimensions=[Number(m['og:image:width'][0]),Number(m['og:image:height'][0])];
  // Magazine posts share the original editorial JPEG. All branded previews
  // remain 1200x630. Verify declared dimensions against the actual file below.
  if(path.startsWith('/magazine/'))assert.ok(dimensions.every(n=>Number.isInteger(n)&&n>=600),path);
  else assert.deepEqual(dimensions,[1200,630],path);
  const img=asURL(m['og:image'][0],path);assert.ok(sameHost(img)&&img.pathname.endsWith('.jpg'));if(share.has(img.pathname))assert.deepEqual(share.get(img.pathname),dimensions);
  share.set(img.pathname,dimensions);
  if(path!=='/'){
   const crumb=d.schemas.find(x=>x['@type']==='BreadcrumbList');assert.ok(crumb,path);const list=crumb.itemListElement;
   assert.equal(list[0].item,domain+'/');assert.equal(list.at(-1).item,domain+path);
   for(const [i,x] of list.entries()){assert.equal(x.position,i+1);assert.ok(x.name);validateLink(x.item,path);}
  }
  if(path.startsWith('/magazine/')&&path!=='/magazine/'){
   const z=d.schemas.find(x=>x['@type']==='Article');assert.ok(z&&z.headline&&z.description&&z.datePublished&&z.articleSection&&z.inLanguage==='ko',path);
   assert.equal(z.mainEntityOfPage,domain+path);validateLink(z.mainEntityOfPage,path);
   const a=asURL(z.image,path);assert.ok(sameHost(a));assets.add(a.pathname);
  }
  for(const link of d.links)validateLink(link,path);
  for(const [href,target] of d.launch){assert.equal(asURL(href,path).pathname,'/game/');assert.equal(target,'forzaeleven-game');}
  for(const link of d.assets){const u=asURL(link,path);if(sameHost(u))assets.add(u.pathname+u.search);}
 }
 assert.deepEqual(parsed['/game/'].canon,[domain+'/game/']);assert.ok(parsed['/game/'].title);
 assert.ok(parsed['/404.html'].metas.robots[0].includes('noindex'));assert.ok(parsed['/404.html'].links.includes('/')&&parsed['/404.html'].links.includes('/game/'));
 const sitemap=await (await page.request.get(base+'/sitemap.xml')).text();
 const urls=await page.evaluate(s=>[...new DOMParser().parseFromString(s,'application/xml').querySelectorAll('loc')].map(e=>e.textContent),sitemap);
 assert.deepEqual(new Set(urls),new Set([...paths,'/game/'].map(p=>domain+p)));
 const robots=await (await page.request.get(base+'/robots.txt')).text();
 assert.ok(robots.includes('Sitemap: '+domain+'/sitemap.xml')&&robots.includes('Allow: /'));
 for(const route of ['/game/tests/','/game/3d-test/','/tests/','/docs/','/scripts/'])assert.ok(robots.includes('Disallow: '+route));
 const llms=await (await page.request.get(base+'/llms.txt')).text();
 for(const u of llms.match(/https:\/\/forzaeleven\.com\/[^\s)\]]*/g)||[])validateLink(u,'/');
 for(const [u,size] of share){const res=await page.request.get(base+u);assert.ok(res.ok(),u);assert.deepEqual(jpegSize(await res.body()),size,u);}
 const resources=[...assets];for(let i=0;i<resources.length;i+=10){
  await Promise.all(resources.slice(i,i+10).map(async p=>{const res=await page.request.head(base+p);assert.ok(res.ok(),p+' HTTP '+res.status());}));
 }
 console.log('Portal integrity:',paths.length,'public pages;',urls.length,'sitemap URLs;',linkCount,'internal link checks;',resources.length,'static resources;',share.size,'JPEG share cards; canonical, JSON-LD and noindex checks passed.');
 await page.close();

 // Actual navigation controls and the direct support FAQ route on desktop and phone.
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',isMobile:width<=390,hasTouch:width<=390});
  await p.goto(base+'/',{waitUntil:'domcontentloaded'});
  await p.locator('.fe-site-menu').click();await p.locator('.fe-mega').waitFor({state:'visible'});
  const faq=p.locator('.fe-mega a').filter({hasText:'자주 묻는 질문'});
  const href=await faq.getAttribute('href');assert.equal(asURL(href,'/').search,'?group=faq');
  await faq.click();await p.waitForURL('**/support/?group=faq');assert.equal(await p.locator('.board-list .note:not([hidden])').count(),5);
  await p.goto(base+'/support/#faq');await p.waitForURL('**/support/?group=faq');
  await p.goto(base+'/404.html');assert.ok(await p.locator('h1').isVisible());
  await p.getByRole('link',{name:'홈페이지',exact:true}).click();await p.waitForURL(base+'/');
  await p.goto(base+'/magazine/');await p.locator('.mag-card').first().waitFor();
  assert.ok(await p.locator('h1').isVisible());assert.ok(await p.locator('.fe-site-start').getAttribute('data-game-launch')!==null);
  assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
  await p.close();console.log('Portal navigation and error recovery passed:',width);
 }
 const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
 const n=await nojs.newPage();await n.goto(base+'/database/');assert.equal(await n.locator('h1').textContent(),'구단·선수 도감');assert.ok(await n.locator('noscript p').isVisible());assert.ok(!(await n.locator('.boot').isVisible()));
 // Compare the static lead story to the published board, including when
 // JavaScript is disabled and the client-side refresh never runs.
 await n.goto(base+'/updates/');
 const latest=n.locator('.board-list .note').first();
 const slug=await latest.getAttribute('id'),title=await latest.locator('.entry strong').textContent();
 assert.ok(slug&&title.trim());
 await n.goto(base+'/');
 const lead=n.locator('#latest-updates .home-note').first();
 const destination=asURL(await lead.getAttribute('href'),'/');
 assert.equal(destination.href,asURL('?post='+encodeURIComponent(slug),'/updates/').href);
 assert.equal((await lead.locator('strong').textContent()).trim(),title.trim());
 await nojs.close();
 console.log('Portal final QA: PC/mobile navigation, FAQ compatibility, static catalog heading, fallback news and 404 recovery passed.');
}finally{await browser.close()}
