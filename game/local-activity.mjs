// Operational counts only. Separate anonymous Firebase app; never signs into the
// career account, writes users/careers, or uploads a local career or manager name.
const PREFIX='forza.localActivity.v1.';
const SESSION=PREFIX+'session', EVENT=PREFIX+'event.';
const IDLE=30*60*1000;
let active=false, pending=new Map(), flushing=false, retryTimer, remotePromise, memorySession=null, touchedAt=0;
const storage=()=>{try{return globalThis.localStorage}catch{return null}};
function read(key){try{return storage()?.getItem(key)}catch{return null}}
function write(key,value){try{storage()?.setItem(key,value)}catch{}}
function remove(key){try{storage()?.removeItem(key)}catch{}}
function randomId(){return globalThis.crypto.randomUUID().replaceAll('-','')}
export function sessionEvent(previous,now,makeId=randomId){
 const reuse=previous&&/^s-[a-f0-9]{32}$/.test(previous.id)&&Number.isFinite(previous.at)&&now>=previous.at&&now-previous.at<IDLE;
 return {id:reuse?previous.id:'s-'+makeId(),at:now};
}
export function fixtureKey(career,fixture){
 if(!career?.id||career.qaScenario||!fixture||!Number.isInteger(fixture.homeGoals)||!Number.isInteger(fixture.awayGoals)||![fixture.home,fixture.away].includes(career.clubId))return null;
 return JSON.stringify([career.id,career.season,fixture.competition||fixture.domestic||((fixture.cup||/^R\d+-/.test(fixture.id))?'cup':'league'),fixture.id??fixture.round,fixture.home,fixture.away]);
}
function enqueue(id,kind){pending.set(id,kind);write(EVENT+id,kind);}
function restore(){
 try{const s=storage();for(let i=0;s&&i<s.length;i++){const key=s.key(i);if(!key?.startsWith(EVENT))continue;const id=key.slice(EVENT.length),kind=s.getItem(key);if((kind==='session'&&/^s-[a-f0-9]{32}$/.test(id))||(kind==='match'&&/^m-[a-f0-9]{64}$/.test(id)))pending.set(id,kind);}}catch{}
}
function touch(){
 let previous=memorySession;try{previous=JSON.parse(read(SESSION)||'null')||memorySession}catch{}
 const next=sessionEvent(previous,Date.now());
 if(next.id!==previous?.id)enqueue(next.id,'session');
 memorySession=next;touchedAt=next.at;write(SESSION,JSON.stringify(next));
}
async function remote(){
 if(!remotePromise)remotePromise=(async()=>{
  const [appSdk,authSdk,dbSdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js')]);
  const name='forza-local-activity-v1', app=appSdk.getApps().find(a=>a.name===name)||appSdk.initializeApp({apiKey:'AIzaSyCM7l3S125FLqyj7DObh7F1biIHRTjO72U',authDomain:'fifos-59497.firebaseapp.com',projectId:'fifos-59497',storageBucket:'fifos-59497.firebasestorage.app',messagingSenderId:'438983259194',appId:'1:438983259194:web:db55cd81883a7994b6f103'},name);
  const auth=authSdk.getAuth(app);await auth.authStateReady();
  const user=auth.currentUser|| (await authSdk.signInAnonymously(auth)).user;
  if(!user.isAnonymous)throw Error('Expected dedicated anonymous identity');
  return {db:dbSdk.getFirestore(app),uid:user.uid,api:dbSdk};
 })().catch(e=>{remotePromise=null;throw e});
 return remotePromise;
}
function retry(){if(!active||retryTimer)return;retryTimer=setTimeout(()=>{retryTimer=null;void flush()},60000);}
async function flush(){
 if(!active||flushing)return;restore();if(!pending.size)return;
 flushing=true;
 try{
  const {db,uid,api}=await remote(), aggregate=api.doc(db,'localActivity',uid);
  for(const [id,kind] of pending){
   if(!active)break;
   const receipt=api.doc(db,'localActivity',uid,'events',id);
   await api.runTransaction(db,async tx=>{
    if((await tx.get(receipt)).exists())return;
    const snap=await tx.get(aggregate),old=snap.data()||{};
    tx.set(aggregate,{sessions:(old.sessions||0)+(kind==='session'?1:0),matches:(old.matches||0)+(kind==='match'?1:0),firstSeenAt:old.firstSeenAt||api.serverTimestamp(),lastSeenAt:api.serverTimestamp(),lastEventId:id});
    tx.set(receipt,{kind,recordedAt:api.serverTimestamp()});
   });
   pending.delete(id);remove(EVENT+id);
  }
 }catch(error){console.info('Local activity will retry:',error?.code||error?.message);retry();}
 finally{flushing=false;}
}
export function enterLocal(){active=true;try{touch();void flush()}catch{}}
export function leaveLocal(){active=false;clearTimeout(retryTimer);retryTimer=null;}
export async function recordLocalMatch(career,fixture){
 if(!active)return;
 const key=fixtureKey(career,fixture);if(!key)return;
 try{
  touch();const hash=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  const id='m-'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  enqueue(id,'match');void flush();
 }catch{/* Telemetry must never block or roll back gameplay. */}
}
if(typeof window!=='undefined'){
 const activity=()=>{if(active&&Date.now()-touchedAt>=60000){try{touch();void flush()}catch{}}};
 window.addEventListener('pointerdown',activity,{passive:true});
 window.addEventListener('keydown',activity);
 window.addEventListener('online',()=>{if(active)void flush()});
 document.addEventListener('visibilitychange',()=>{if(active&&!document.hidden){try{touch();void flush()}catch{}}});
}
