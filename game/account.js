import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore,doc,getDocFromServer,runTransaction,serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
const firebaseConfig = {
  apiKey: "AIzaSyCM7l3S125FLqyj7DObh7F1biIHRTjO72U",
  authDomain: "fifos-59497.firebaseapp.com",
  projectId: "fifos-59497",
  storageBucket: "fifos-59497.firebasestorage.app",
  messagingSenderId: "438983259194",
  appId: "1:438983259194:web:db55cd81883a7994b6f103"
};
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const SLOT_IDS=["slot1","slot2","slot3"],PART_SIZE=180000,MAX_PARTS=40;
const core=globalThis.FIFOSCore;
let session=null,listener=()=>{},authEpoch=0,phase="loading",lastError="";
const ref=(uid,slot)=>doc(db,"users",uid,"careers",slot);
const part=(uid,slot,i)=>doc(db,"users",uid,"careers",slot,"parts","part"+i);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Routine saves are silent; only actionable failures interrupt the game.
const status=(text,kind="")=>{const el=document.getElementById("cloud-save-status"),show=kind==="error"&&!!text;if(el){el.textContent=show?text:"";el.dataset.kind=kind;const bar=el.closest(".cloud-save-notice");if(bar){bar.hidden=!show;bar.dataset.kind=kind;bar.querySelector(".cloud-save-controls").hidden=!show;}}return text;};
const assertCareer=c=>{if(!core.validSave(c))throw Error("커리어 저장 데이터가 올바르지 않습니다.");return c;};
export function accountError(error){
 const map={"auth/invalid-credential":"이메일 또는 비밀번호가 올바르지 않습니다.","auth/email-already-in-use":"이미 가입된 이메일입니다.","auth/weak-password":"비밀번호는 6자 이상으로 설정하세요.","auth/invalid-email":"이메일을 확인해 주세요.","auth/too-many-requests":"시도가 많습니다. 잠시 후 다시 시도하세요.","permission-denied":"Firebase 저장소 접근 권한을 확인해 주세요.","unavailable":"네트워크를 확인하고 다시 시도해 주세요."};
 return map[error?.code]||error?.message||"계정 연결에 실패했습니다.";
}
function bytesTo64(bytes){let str="";for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(str);}
function from64(value){const s=atob(value);return Uint8Array.from(s,c=>c.charCodeAt(0));}
async function packCareer(c){
 const raw=new TextEncoder().encode(core.encode([assertCareer(c)]));
 let bytes=raw,codec="utf8";
 if(typeof CompressionStream==="function"&&typeof DecompressionStream==="function"){
  const zipped=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  if(zipped.length<raw.length){bytes=zipped;codec="gzip";}
 }
 const encoded=bytesTo64(bytes),parts=[];
 for(let i=0;i<encoded.length;i+=PART_SIZE)parts.push(encoded.slice(i,i+PART_SIZE));
 if(!parts.length||parts.length>MAX_PARTS)throw Error("저장 데이터 용량 한도를 초과했습니다. 백업을 내려받아 보존하세요.");
 return {codec,parts};
}
async function unpackCareer(codec,parts){
 let bytes=from64(parts.join(""));
 if(codec==="gzip"){
  if(typeof DecompressionStream!=="function")throw Error("압축 저장을 지원하는 최신 브라우저가 필요합니다.");
  bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
 }else if(codec!=="utf8")throw Error("알 수 없는 저장 형식입니다.");
 const records=core.read({getItem:()=>new TextDecoder().decode(bytes)});
 if(records.length!==1)throw Error("커리어 데이터가 올바르지 않습니다.");
 return assertCareer(records[0]);
}
function checkHeader(m){
 if(!Number.isInteger(m.revision)||m.revision<1||!Number.isInteger(m.partCount)||m.partCount<1||m.partCount>MAX_PARTS||typeof m.careerId!=="string")throw Error("저장 슬롯 정보가 올바르지 않습니다.");
}
async function loadSlot(uid,slot){
 for(let attempt=0;attempt<2;attempt++){
  const snap=await getDocFromServer(ref(uid,slot));
  if(!snap.exists())return {slot,revision:0,record:null};
  const meta=snap.data();checkHeader(meta);
  const chunks=await Promise.all(Array.from({length:meta.partCount},(_,i)=>getDocFromServer(part(uid,slot,i))));
  if(chunks.some(s=>!s.exists()||s.data().revision!==meta.revision||typeof s.data().data!=="string"))continue;
  const record=await unpackCareer(meta.codec,chunks.map(s=>s.data().data));
  if(record.id!==meta.careerId)throw Error("저장 슬롯 ID가 일치하지 않습니다.");
  return {slot,revision:meta.revision,record};
 }
 throw Error("다른 기기에서 저장 중입니다. 다시 불러와 주세요.");
}
async function writeSlot(uid,slot,expected,record,claims=[],existingWelcome=false){
 const packed=await packCareer(record);
 return runTransaction(db,async tx=>{
  const r=ref(uid,slot),old=await tx.get(r),m=old.exists()?old.data():null;
  if(m)checkHeader(m);
  if((m?.revision||0)!==expected||(m&&m.careerId!==record.id))throw Error("다른 기기에서 커리어가 변경되었습니다. 기존 클라우드 저장을 덮어쓰지 않았습니다.");
  const welcome=record.welcomeBundle===1&&(!m||existingWelcome);
  if(claims.length||welcome){
   const owner=doc(db,"users",uid),profile=await tx.get(owner),paid=profile.data()?.managerPrizes||[];
   if(claims.some(id=>paid.includes(id)))throw Error("이미 다른 커리어에서 받은 업적 보상입니다. 다시 로그인해 주세요.");
   if(welcome&&(profile.data()?.welcomePending===false||profile.data()?.welcomeCareer||!profile.exists()))throw Error("이미 가입 보상을 받은 계정입니다. 다시 로그인해 주세요.");
   tx.update(owner,{...(claims.length?{managerPrizes:[...new Set([...paid,...claims])]}:{}),...(welcome?{welcomePending:false,welcomeCareer:record.id}:{})});
  }
  const revision=expected+1;
  for(let i=0;i<packed.parts.length;i++)tx.set(part(uid,slot,i),{revision,data:packed.parts[i]});
  for(let i=packed.parts.length;i<(m?.partCount||0);i++)tx.delete(part(uid,slot,i));
  tx.set(r,{careerId:record.id,manager:record.manager,clubId:record.clubId,leagueId:record.leagueId,season:String(record.season??""),round:Number(record.round||1),createdAt:record.createdAt||"",updatedAt:serverTimestamp(),revision,codec:packed.codec,partCount:packed.parts.length});
  return revision;
 });
}
async function removeSlot(uid,slot,expected,id){
 return runTransaction(db,async tx=>{
  const r=ref(uid,slot),old=await tx.get(r);if(!old.exists()||old.data().revision!==expected||old.data().careerId!==id)throw Error("다른 기기에서 저장이 변경되었습니다.");
  const m=old.data();checkHeader(m);for(let i=0;i<m.partCount;i++)tx.delete(part(uid,slot,i));tx.delete(r);
 });
}
async function profile(user){
 const r=doc(db,"users",user.uid);
 return runTransaction(db,async tx=>{
  const old=await tx.get(r);
  tx.set(r,{email:user.email||"",displayName:user.displayName||"",providerId:"password",isAnonymous:false,updatedAt:serverTimestamp(),...(!old.exists()?{createdAt:serverTimestamp(),welcomePending:true}:{})},{merge:true});
  return {welcomePending:!old.exists()||(old.data().welcomePending!==false&&!old.data().welcomeCareer),managerPrizes:old.data()?.managerPrizes||[]};
 });
}
// Pending account snapshots are stored in IndexedDB, never in the shared legacy save key.
let backupDB;
function backupStore(){
 if(!backupDB)backupDB=new Promise((resolve,reject)=>{const req=indexedDB.open("fifos-cloud-recovery-v1",1);req.onupgradeneeded=()=>req.result.createObjectStore("pending");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
 return backupDB;
}
async function readBackup(uid){
 const d=await backupStore();
 return new Promise((resolve,reject)=>{const r=d.transaction("pending").objectStore("pending").get(uid);r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error);});
}
async function persistBackup(s){
 const pending=[...s.pending].map(([slot,v])=>({slot,expected:v.expected,record:v.record}));
 const d=await backupStore();return new Promise((resolve,reject)=>{const tx=d.transaction("pending","readwrite"),store=tx.objectStore("pending");if(pending.length)store.put(pending,s.uid);else store.delete(s.uid);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
}
function backup(s){s.backupTail=s.backupTail.catch(()=>{}).then(()=>persistBackup(s)).catch(()=>{s.backupFailed=true;status("로컬 복구 백업 실패 · 클라우드 저장을 확인하세요.","error");});return s.backupTail;}
function current(s){return session===s&&auth.currentUser?.uid===s.uid;}
function publish(s){if(!current(s))return;if(s.error)status(s.error+" · 저장 재시도 또는 백업 다운로드","error");else if(s.pending.size)status("클라우드 저장 중…","pending");else status("클라우드 저장 완료","ok");}
async function flush(s){
 if(!current(s)||s.busy||s.error||!s.pending.size)return;
 s.busy=true;publish(s);
 try{
  while(current(s)&&s.pending.size&&!s.error){
   const [slot,item]=s.pending.entries().next().value;
   const nextRev=await writeSlot(s.uid,slot,item.expected,item.record);
   const entry=s.slots.find(x=>x.slot===slot);entry.revision=nextRev;
   const latest=s.pending.get(slot);if(latest===item)s.pending.delete(slot);else if(latest)latest.expected=nextRev;
   await backup(s);
  }
 }catch(error){s.error=accountError(error);await backup(s);}
 finally{s.busy=false;publish(s);}
}
function schedule(s){publish(s);backup(s);if(!s.timer)s.timer=setTimeout(()=>{s.timer=null;flush(s);},250);}
function makeSession(uid,loaded,user){
 const s={uid,user,slots:loaded,pending:new Map(),error:"",busy:false,timer:null,backupTail:Promise.resolve(),backupFailed:false};
 s.storage={getItem:key=>key===core.SAVE_KEY?core.encode(s.slots.flatMap(x=>x.record?[x.record]:[]).sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||"")))):null,
 setItem(key,raw){
  if(key!==core.SAVE_KEY||!current(s)||phase!=="cloud")throw Error("계정 저장소가 연결되지 않았습니다.");
  if(s.claiming)throw Error("업적 보상 저장 중입니다.");
  if(s.deleting)throw Error("클라우드 커리어 삭제가 끝날 때까지 기다려 주세요.");
  if(s.error)throw Error(s.error+" · 클라우드 저장을 다시 확인하세요.");
  const rows=core.read({getItem:()=>raw});if(rows.length>3||new Set(rows.map(x=>x.id)).size!==rows.length)throw Error("계정별 최대 3개의 커리어를 저장할 수 있습니다.");
  if(s.slots.some(x=>x.record&&!rows.some(r=>r.id===x.record.id)))throw Error("저장 목록에서 삭제 기능을 이용해 주세요.");
  for(const record of rows){
   let entry=s.slots.find(x=>x.record?.id===record.id);if(!entry)entry=s.slots.find(x=>!x.record);
   if(!entry)throw Error("저장 슬롯이 모두 사용 중입니다.");
   if(same(entry.record,record))continue;
   if(record.welcomeBundle===1)s.welcomePending=false;entry.record=record;const old=s.pending.get(entry.slot);s.pending.set(entry.slot,{record,expected:old?.expected??entry.revision});
  }
   schedule(s);
  },
  updateCareer(previous,next){
   if(!current(s)||phase!=="cloud")throw Error("계정 저장소가 연결되지 않았습니다.");
   if(s.claiming)throw Error("업적 보상 저장 중입니다.");
   if(s.deleting)throw Error("클라우드 커리어 삭제가 끝날 때까지 기다려 주세요.");
   if(s.error)throw Error(s.error+" · 클라우드 저장을 다시 확인하세요.");
   const entry=s.slots.find(x=>x.record?.id===previous.id);
   if(!entry||!same(entry.record,previous))throw Error("다른 창에서 커리어가 변경되었습니다. 시작 화면에서 다시 불러오세요.");
   if(!core.validSave(next)||next.id!==previous.id)throw Error("커리어 저장 상태가 일치하지 않습니다.");
   entry.record=next;const old=s.pending.get(entry.slot);s.pending.set(entry.slot,{record:next,expected:old?.expected??entry.revision});
   schedule(s);return s.slots.flatMap(x=>x.record?[x.record]:[]).sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||"")));
  }};
 return s;
}
async function activeAdmin(user){
 if(!user)return false;
 try{const snap=await getDocFromServer(doc(db,"admins",user.uid));const admin=snap.data();return snap.exists()&&admin.role==="super_admin"&&admin.status==="active";}
 catch{return false;}
}
async function useAccount(user,epoch){
 phase="loading";lastError="";listener();
 try{
  const {welcomePending,managerPrizes}=await profile(user);
  const [loaded,isAdmin]=await Promise.all([Promise.all(SLOT_IDS.map(slot=>loadSlot(user.uid,slot))),activeAdmin(user)]);
  if(epoch!==authEpoch||auth.currentUser?.uid!==user.uid)return;
  const s=makeSession(user.uid,loaded,user);
  let saved=[];try{saved=await readBackup(user.uid);}catch{s.backupFailed=true;}
  if(epoch!==authEpoch||auth.currentUser?.uid!==user.uid)return;
  for(const entry of saved){
   const slot=s.slots.find(x=>x.slot===entry.slot);if(!slot||!core.validSave(entry.record))continue;
   if(same(slot.record,entry.record))continue;
   if(slot.revision!==entry.expected){s.pending.set(entry.slot,{record:entry.record,expected:entry.expected});s.error="다른 기기 저장과 충돌한 복구 백업이 있습니다.";continue;}
   slot.record=entry.record;s.pending.set(entry.slot,{record:entry.record,expected:entry.expected});
  }
  if(isAdmin){
   for(const entry of s.slots.filter(x=>x.record?.id==="admin-cec-final-v1"&&x.record?.qaScenario==="cec-final-v1"&&!s.pending.has(x.slot))){
    if(epoch!==authEpoch||auth.currentUser?.uid!==user.uid)return;
    try{await removeSlot(user.uid,entry.slot,entry.revision,entry.record.id);entry.record=null;entry.revision=0;}
    catch(error){console.warn("종료된 관리자 테스트 저장 정리 대기",error);}
   }
  }
  if(epoch!==authEpoch||auth.currentUser?.uid!==user.uid)return;
  s.managerPrizes=managerPrizes;s.isAdmin=isAdmin;
  s.welcomePending=welcomePending&&!s.slots.some(x=>x.record?.welcomeBundle===1);
  session=s;phase="cloud";listener();publish(s);if(s.pending.size&&!s.error)schedule(s);
 }catch(error){if(epoch!==authEpoch)return;phase="error";lastError=accountError(error);listener();}
}
export function connect(onChange){
 listener=onChange;
 onAuthStateChanged(auth,user=>{
  const epoch=++authEpoch;
  if(session?.timer)clearTimeout(session.timer);
  session=null;status("");lastError="";
  if(!user||user.isAnonymous){phase="signedout";listener();return;}
  useAccount(user,epoch);
 },error=>{phase="error";lastError=accountError(error);listener();});
}
export function view(){return {isAdmin:!!session?.isAdmin,managerPrizes:session?.managerPrizes||[],welcomePending:!!session?.welcomePending,phase,error:lastError,uid:session?.uid,email:session?.user.email||"",signedIn:!!auth.currentUser&&!auth.currentUser.isAnonymous,saveError:session?.error||"",count:session?.slots.filter(x=>x.record).length||0,pending:session?.pending.size||0};}
export const storage=()=>session?.storage;
export async function login(email,password,signup){return signup?createUserWithEmailAndPassword(auth,email,password):signInWithEmailAndPassword(auth,email,password);}
export async function reset(email){return sendPasswordResetEmail(auth,email);}
export async function reconnect(){if(auth.currentUser&&!auth.currentUser.isAnonymous)await useAccount(auth.currentUser,++authEpoch);}
export async function logout(){const s=session;if(s){await flush(s);if(s.pending.size||s.busy)throw Error("아직 저장되지 않은 커리어가 있습니다. 저장 재시도 후 로그아웃하세요.");}await signOut(auth);}
export function retry(){const s=session;if(!s)return;s.error="";flush(s);}
export function downloadBackup(){const s=session;if(!s||!s.pending.size)throw Error("다운로드할 미저장 데이터가 없습니다.");const url=URL.createObjectURL(new Blob([JSON.stringify([...s.pending.values()].map(v=>v.record))],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="FORZA-ELEVEN-Cloud-Recovery.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
// Commit the account receipt and career inventory in the same transaction.
export async function claimManagerPrizes(before,next,claims){
 if(before?.qaScenario||next?.qaScenario)throw Error("테스트 커리어는 계정 업적 보상을 지급하지 않습니다.");
 const s=session;
 if(!s||!current(s)||s.error||s.deleting||s.claiming||s.busy)throw Error("클라우드 저장이 끝난 뒤 다시 시도해 주세요.");
 if(s.pending.size)await flush(s);
 if(!current(s)||s.error||s.pending.size||s.busy||s.deleting||s.claiming)throw Error("클라우드 저장 상태를 확인해 주세요.");
 const entry=before?s.slots.find(x=>x.record?.id===before.id):s.slots.find(x=>!x.record);
 if(!claims.length||!entry||!same(entry.record,before)||(!before&&s.slots.some(x=>x.record?.id===next.id)))throw Error("커리어가 변경되었습니다. 다시 불러와 주세요.");
 if(s.slots.some(x=>x.record?.managerPrizes?.some(id=>claims.includes(id))))throw Error("이미 받은 업적 보상입니다.");
 s.claiming=true;s.busy=true;
 try{
  const revision=await writeSlot(s.uid,entry.slot,entry.revision,next,claims);
  if(!current(s))throw Error("계정이 바뀌었습니다. 다시 로그인해 수령 기록을 확인하세요.");
  entry.revision=revision;entry.record=next;if(next.welcomeBundle===1)s.welcomePending=false;s.managerPrizes=[...new Set([...s.managerPrizes,...claims])];
 }finally{s.claiming=false;s.busy=false;publish(s);}
}
export async function claimWelcome(before,next){
 const s=session;
 if(!s||!current(s)||!s.welcomePending||before?.qaScenario||before?.welcomeBundle===1||next?.welcomeBundle!==1||before?.id!==next?.id)throw Error("이미 받은 보상이거나 수령할 수 없습니다.");
 if(s.error||s.deleting||s.claiming||s.busy)throw Error("클라우드 저장이 끝난 뒤 다시 시도해 주세요.");
 if(s.pending.size)await flush(s);
 if(!current(s)||s.error||s.pending.size||s.busy||s.deleting||s.claiming||!s.welcomePending)throw Error("클라우드 저장 상태를 확인해 주세요.");
 const entry=s.slots.find(x=>x.record?.id===before.id);
 if(!entry||!same(entry.record,before)||s.slots.some(x=>x.record?.welcomeBundle===1))throw Error("수령 기록이 변경되었습니다. 다시 로그인해 주세요.");
 s.claiming=true;s.busy=true;
 try{
  const revision=await writeSlot(s.uid,entry.slot,entry.revision,next,[],true);
  if(!current(s))throw Error("계정이 변경되었습니다. 다시 로그인해 주세요.");
  entry.revision=revision;entry.record=next;s.welcomePending=false;
 }finally{s.claiming=false;s.busy=false;publish(s);}
}
export async function deleteCareer(id,confirmation){
 if(confirmation!=="삭제에 동의합니다.")throw Error("삭제 동의 문구를 정확히 입력하세요.");
 const s=session;if(!s||!current(s)||s.pending.size||s.busy||s.deleting)throw Error("클라우드 저장이 끝난 후 삭제할 수 있습니다.");
 const entry=s.slots.find(x=>x.record?.id===id);if(!entry)throw Error("저장된 커리어를 찾을 수 없습니다.");
 s.deleting=true;try{await removeSlot(s.uid,entry.slot,entry.revision,id);if(!current(s))return;entry.record=null;entry.revision=0;publish(s);}finally{s.deleting=false;}
}
window.addEventListener("beforeunload",event=>{if(session?.pending.size||session?.busy){event.preventDefault();event.returnValue="";}});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&session?.pending.size&&!session.error)flush(session);});
