import { memberKind, countValue, summarize } from "./member-model.mjs?v=1";
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, collectionGroup, doc, getDocFromServer, getCountFromServer, getDocsFromServer, query, orderBy, documentId, startAfter, limit } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// Firebase Web configuration is a public client identifier, not an admin credential.
// Keep privileged Admin SDK keys and service-account files out of this repository.
const firebaseConfig = {
  apiKey: "AIzaSyCM7l3S125FLqyj7DObh7F1biIHRTjO72U",
  authDomain: "fifos-59497.firebaseapp.com",
  projectId: "fifos-59497",
  storageBucket: "fifos-59497.firebasestorage.app",
  messagingSenderId: "438983259194",
  appId: "1:438983259194:web:db55cd81883a7994b6f103"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
const loginScreen = $("login-screen");
const deniedScreen = $("denied-screen");
const workspace = $("workspace");
const message = $("login-message");

function showScreen(screen) {
  loginScreen.hidden = screen !== "login";
  deniedScreen.hidden = screen !== "denied";
  workspace.hidden = screen !== "workspace";
}
function friendlyError(error) {
  const code = error?.code || "";
  const messages = {
    "auth/invalid-email": "이메일 형식이 올바르지 않습니다.",
    "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다. 비밀번호 변경 여부도 확인해 주세요.",
    "auth/wrong-password": "비밀번호가 올바르지 않습니다.",
    "auth/user-not-found": "해당 이메일의 Firebase Authentication 계정이 없습니다.",
    "auth/user-disabled": "이 계정은 Firebase Authentication에서 비활성화되어 있습니다.",
    "auth/too-many-requests": "로그인 시도가 많습니다. 잠시 후 다시 시도해 주세요.",
    "auth/network-request-failed": "네트워크 연결을 확인해 주세요.",
    "auth/operation-not-allowed": "Firebase Authentication에서 이메일/비밀번호 로그인 제공업체를 활성화해 주세요.",
    "auth/unauthorized-domain": "Firebase Authentication > Settings > Authorized domains에 현재 사이트 도메인을 추가해 주세요.",
    "auth/invalid-api-key": "Firebase 웹 앱의 연결 정보가 올바르지 않습니다.",
    "auth/api-key-not-valid": "Firebase 웹 앱의 연결 정보가 올바르지 않습니다.",
    "auth/app-not-authorized": "Firebase 프로젝트에서 현재 웹 앱 또는 도메인의 인증 설정을 확인해 주세요."
  };
  const message = messages[code] || "Firebase 인증 오류가 발생했습니다.";
  return code ? `${message} (오류 코드: ${code})` : message;
}
async function verifyAdmin(user) {
  // Admin access is based on the protected admins/{uid} record.
  // Firestore rules allow a signed-in user to read only their own admin record.
  if (!user || user.isAnonymous) return false;
  const adminSnap = await getDocFromServer(doc(db, "admins", user.uid));
  if (!adminSnap.exists()) return false;
  const adminData = adminSnap.data();
  return adminData.role === "super_admin" && adminData.status === "active";
}
async function scanCollection(source, current = () => true) {
  const rows = []; let cursor;
  while (current()) {
    const page = await getDocsFromServer(query(source, orderBy(documentId()), ...(cursor ? [startAfter(cursor)] : []), limit(250)));
    if (!current()) return [];
    rows.push(...page.docs);
    if (page.docs.length < 250) return rows;
    cursor = page.docs.at(-1);
  }
  return [];
}
function metric(id, value) { $(id).textContent = value == null ? "—" : value.toLocaleString("ko-KR"); }
async function loadOverview() {
  const uid = verifiedUid;
  const current = () => !!uid && verifiedUid === uid && auth.currentUser?.uid === uid;
  $("connection-status").textContent = "연결됨";
  $("auth-state").textContent = "인증 연결됨";
  $("db-state").textContent = "조회 대기";
  const systemMetric = $("metric-system");
  systemMetric.textContent = "확인 중"; systemMetric.classList.remove("warn");
  const [users, locals, careers] = await Promise.allSettled([
    scanCollection(collection(db, "users"), current),
    scanCollection(collection(db, "localActivity"), current),
    getCountFromServer(collectionGroup(db, "careers"))
  ]);
  if (!current()) return;
  const userData = users.status === "fulfilled" ? users.value.map(x => x.data()) : [];
  const localData = locals.status === "fulfilled" ? locals.value.map(x => x.data()) : [];
  const counts = summarize(userData, localData);
  metric("metric-members", users.status === "fulfilled" ? counts.member : null);
  metric("metric-tests", users.status === "fulfilled" ? counts.test : null);
  metric("metric-local", locals.status === "fulfilled" ? counts.local : null);
  metric("metric-sessions", locals.status === "fulfilled" ? counts.sessions : null);
  metric("metric-matches", locals.status === "fulfilled" ? counts.matches : null);
  metric("metric-careers", careers.status === "fulfilled" ? careers.value.data().count : null);
  const ok = users.status === "fulfilled" && locals.status === "fulfilled";
  $("db-state").textContent = ok ? "연결됨" : "일부 조회 실패";
  systemMetric.textContent = ok ? "연결됨" : "조회 확인 필요";
  systemMetric.classList.toggle("warn", !ok);
  $("overview-activity-note").textContent = locals.status === "fulfilled" ? "로컬 통계는 집계 기능 적용 이후의 브라우저별 기록입니다." : "로컬 통계 조회 실패 · Firebase 익명 인증 및 Firestore 규칙 게시 상태를 확인하세요.";
}

const PAGE_SIZE = 50;
let viewVersion = 0;
let verifiedUid = null;
let listState = null;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const scalar = (...values) => values.find(v => (typeof v === "string" && v.trim()) || (typeof v === "number" && Number.isFinite(v))) ?? "";
function formatDate(value) {
  if (!value) return "—";
  try {
    const d = typeof value.toDate === "function" ? value.toDate() : new Date(value);
    return Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul" }).format(d) : "—";
  } catch { return "—"; }
}
function memberRow(snap) {
  const d = snap.data() || {}, kind = memberKind(d);
  return { uid: snap.id, kind, label: scalar(d.displayName, d.nickname, d.username, d.name), email: scalar(d.email), status: scalar(d.status, d.disabled === true ? "비활성" : ""), created: formatDate(d.createdAt || d.created), lastSeen: formatDate(d.lastSeenAt || d.lastLoginAt || d.updatedAt) };
}
function localRow(snap) {
  const d = snap.data() || {};
  return { uid: snap.id, kind: "local", label: "로컬 " + snap.id.slice(0, 8), email: "", created: formatDate(d.firstSeenAt), lastSeen: formatDate(d.lastSeenAt), sessions: countValue(d.sessions), matches: countValue(d.matches) };
}
function careerRow(snap) {
  const d = snap.data() || {};
  const c = d.career && typeof d.career === "object" ? d.career : d.state && typeof d.state === "object" ? d.state : d;
  return { uid: snap.ref.parent.parent?.id || "", id: scalar(d.careerId, snap.id), manager: scalar(c.manager, c.managerName, d.managerName), club: scalar(c.clubName, c.clubId, d.clubName), league: scalar(c.leagueName, c.leagueId, d.leagueName), season: scalar(c.season, d.season), round: scalar(c.round, d.round), updated: formatDate(d.updatedAt || c.updatedAt || c.createdAt || d.createdAt) };
}
function ownList(state) { return listState === state && state.version === viewVersion && verifiedUid && auth.currentUser?.uid === verifiedUid; }
function listError(error) {
  if (error?.code === "permission-denied") return "관리자 로그인은 정상입니다. 현재 Firestore 규칙에서 이 목록의 조회가 허용되지 않았습니다.";
  if (error?.code === "failed-precondition") return "이 조회에 필요한 Firestore 인덱스가 아직 준비되지 않았습니다.";
  return "데이터를 불러오지 못했습니다. 네트워크를 확인한 후 다시 시도해 주세요.";
}
function listHeader(state) {
  const members = state.view === "members";
  return '<section class="panel list-panel"><div class="panel-heading list-heading"><div><h3>' + (members ? '등록 회원' : '저장 커리어') + '</h3><p class="list-caption">' + (members ? 'Firestore users 컬렉션에 등록된 회원' : 'Firestore에 저장된 감독 커리어') + '</p></div><button type="button" class="table-button" id="list-refresh">새로고침</button></div>' +
    (members ? '' : '<form id="career-filter" class="filter-line"><label for="career-uid">회원 UID</label><input id="career-uid" value="' + escapeHtml(state.uid) + '" placeholder="전체 회원 또는 특정 UID" autocomplete="off" spellcheck="false"><button class="table-button" type="submit">조회</button><button class="table-button" type="button" id="career-clear">전체</button></form>') +
    '<div class="list-tools"><label class="list-search"><span class="sr-only">불러온 목록 검색</span><input id="list-search" type="search" placeholder="' + (members ? '이름, 이메일, UID 검색' : '감독명, 구단, 리그, UID 검색') + '" autocomplete="off"></label><span id="list-count" class="list-caption" aria-live="polite"></span></div><div id="list-status" class="list-status" role="status" hidden></div><div class="table-scroll"><table class="admin-table"><thead><tr>' +
    (members ? ['회원','UID','가입 유형','프로필 상태','가입일','최근 활동','커리어'] : ['감독','회원 UID','커리어 ID','구단','리그','시즌','라운드','최근 저장']).map(v => '<th scope="col">' + v + '</th>').join('') +
    '</tr></thead><tbody id="list-body"></tbody></table></div><div class="list-footer"><span class="list-caption">검색은 불러온 목록을 대상으로 합니다.</span><button class="table-button" id="list-more" type="button" hidden>50개 더 보기</button></div><p class="list-caption list-note">' +
    (members ? 'Firebase Authentication 전체 계정의 목록이 아닌 Firestore 회원 프로필 기준입니다. 계정 유형·상태는 프로필에 저장된 정보입니다.' : '브라우저에만 저장된 커리어는 여기에 표시되지 않습니다.') + '</p></section>';
}
function renderListRows(state) {
  if (!ownList(state)) return;
  const term = ($("list-search").value || "").trim().toLowerCase();
  const rows = state.rows.filter(row => Object.values(row).some(v => String(v).toLowerCase().includes(term)));
  const cell = v => '<td>' + escapeHtml(v === "" || v == null ? "—" : v) + '</td>';
  const mono = v => '<td class="mono-cell">' + escapeHtml(v || "—") + '</td>';
  const members = state.view === "members";
  $("list-body").innerHTML = rows.map(r => members
    ? '<tr><td><strong>' + escapeHtml(r.label || r.email || "이름 미등록") + '</strong>' + (r.email && r.email !== r.label ? '<small>' + escapeHtml(r.email) + '</small>' : '') + '</td>' + mono(r.uid) + cell(r.type) + cell(r.status) + cell(r.created) + cell(r.lastSeen) + '<td><button type="button" class="table-button row-button" data-career-uid="' + escapeHtml(r.uid) + '">보기</button></td></tr>'
    : '<tr>' + cell(r.manager) + mono(r.uid) + mono(r.id) + cell(r.club) + cell(r.league) + cell(r.season) + cell(r.round) + cell(r.updated) + '</tr>').join("") ||
    '<tr><td colspan="' + (members ? 7 : 8) + '" class="empty-row">' + (state.loading ? '불러오는 중…' : state.error ? '목록을 불러오지 못했습니다.' : term ? '검색 결과가 없습니다.' : members ? 'Firestore에 등록된 회원 프로필이 없습니다.' : 'Firestore에 저장된 커리어가 없습니다.') + '</td></tr>';
  $("list-count").textContent = "불러온 " + state.rows.length.toLocaleString("ko-KR") + "개 · 표시 " + rows.length.toLocaleString("ko-KR") + "개";
  $("list-more").hidden = !state.more && !state.loading;
  $("list-more").disabled = state.loading;
  $("list-more").textContent = state.loading ? "불러오는 중…" : "50개 더 보기";
  $("list-refresh").disabled = state.loading;
  const status = $("list-status");
  status.hidden = !state.error;
  status.textContent = state.error || "";
}
async function fetchList(state) {
  if (!ownList(state) || state.loading) return;
  state.loading = true;
  state.error = "";
  renderListRows(state);
  try {
    const source = state.view === "members" ? collection(db, "users") : state.uid ? collection(db, "users", state.uid, "careers") : collectionGroup(db, "careers");
    const constraints = [orderBy(documentId()), ...(state.cursor ? [startAfter(state.cursor)] : []), limit(PAGE_SIZE + 1)];
    const result = await getDocsFromServer(query(source, ...constraints));
    if (!ownList(state)) return;
    const page = result.docs.slice(0, PAGE_SIZE);
    state.rows.push(...page.map(state.view === "members" ? memberRow : careerRow));
    if (page.length) state.cursor = page[page.length - 1];
    state.more = result.docs.length > PAGE_SIZE;
  } catch (error) {
    if (!ownList(state)) return;
    state.error = listError(error) + (state.view === "careers" && !state.uid ? " 회원 관리에서 개별 회원의 커리어를 조회할 수도 있습니다." : "");
    state.more = false;
  } finally {
    if (ownList(state)) { state.loading = false; renderListRows(state); }
  }
}
function openList(view, uid = "") {
  const state = { view, uid, version: viewVersion, rows: [], cursor: null, more: false, loading: false, error: "" };
  listState = state;
  $("module-view").insertAdjacentHTML("beforeend", listHeader(state));
  $("list-search").addEventListener("input", () => renderListRows(state));
  $("list-refresh").addEventListener("click", () => renderView(view, uid));
  $("list-more").addEventListener("click", () => fetchList(state));
  $("list-body").addEventListener("click", event => {
    const button = event.target.closest("[data-career-uid]");
    if (button && ownList(state)) renderView("careers", button.dataset.careerUid);
  });
  if (view === "careers") {
    $("career-filter").addEventListener("submit", event => {
      event.preventDefault();
      const value = $("career-uid").value.trim();
      if (value.includes("/") || value === "." || value === "..") { $("career-uid").setCustomValidity("올바른 회원 UID를 입력해 주세요."); $("career-uid").reportValidity(); return; }
      renderView("careers", value);
    });
    $("career-uid").addEventListener("input", event => event.target.setCustomValidity(""));
    $("career-clear").addEventListener("click", () => renderView("careers"));
  }
  fetchList(state);
}

const memberLabels = { member: "일반 회원", test: "QA 테스트", local: "로컬 이용자", "legacy-local": "기존 게스트" };
function openMembers() {
  const version = viewVersion, uid = verifiedUid;
  const current = () => version === viewVersion && uid === verifiedUid && auth.currentUser?.uid === uid;
  const root = $("module-view");
  root.insertAdjacentHTML("beforeend", `<section class="panel member-panel">
    <div class="panel-heading"><div><h3>이용자 현황</h3><p class="list-caption">일반 회원과 QA 계정을 구분해 조회합니다. 로컬은 브라우저별 익명 기록입니다. 기존 게스트 계정도 로컬 탭에서 별도 유형으로 표시합니다.</p></div><button type="button" id="member-refresh" class="table-button">새로고침</button></div>
    <div class="member-tabs" role="group" aria-label="이용자 유형">
      <button type="button" class="member-tab" data-kind="member" aria-pressed="true">일반 회원 <strong id="count-member">—</strong></button>
      <button type="button" class="member-tab" data-kind="test" aria-pressed="false">QA 테스트 <strong id="count-test">—</strong></button>
      <button type="button" class="member-tab" data-kind="local" aria-pressed="false">로컬 이용자 <strong id="count-local">—</strong></button>
      <button type="button" class="member-tab" data-kind="all" aria-pressed="false">전체 <strong id="count-all">—</strong></button>
    </div>
    <div class="local-summary" id="local-summary" hidden><div><span>누적 접속 세션</span><strong id="local-sessions">—</strong></div><div><span>완료 경기</span><strong id="local-matches">—</strong></div></div>
    <div class="list-tools"><label class="list-search"><span class="sr-only">이용자 검색</span><input id="member-search" type="search" placeholder="이름, 이메일, 이용 ID 검색" autocomplete="off"></label><span class="list-caption" id="member-total" aria-live="polite">조회 중…</span></div>
    <p id="member-status" class="list-status" role="status" hidden></p><div class="table-scroll member-scroll"><table class="admin-table member-table"><thead><tr><th>이용자</th><th>유형</th><th>커리어 / 구단</th><th>접속</th><th>완료 경기</th><th>최근 활동</th><th>상세</th></tr></thead><tbody id="member-body"></tbody></table></div>
    <div class="list-footer"><span class="list-caption">UID는 상세에서 확인할 수 있습니다.</span><button type="button" id="member-more" class="table-button" hidden>50명 더 보기</button></div>
    <p class="list-caption">QA는 알려진 테스트 이메일 형식으로 분류됩니다. 일반 회원은 등록 프로필 기준이며, 로컬 접속은 30분 활동 간격 기준입니다. 이전 로컬 기록은 소급 집계되지 않습니다.</p></section>`);
  let rows = [], selected = "member", visible = PAGE_SIZE, loading = true, usersOk = false, localsOk = false, summary = null;
  const details = new Map();
  const count = v => v == null ? "—" : v.toLocaleString("ko-KR");
  const cell = (label, content) => `<td data-label="${label}">${content}</td>`;
  function render() {
    if (!current()) return;
    const term = $("member-search").value.trim().toLowerCase();
    const filtered = rows.filter(r => (selected === "all" || r.kind === selected || (selected === "local" && r.kind === "legacy-local")) && (!term || [r.label,r.email,r.uid,details.get(r.uid)?.text].some(v => String(v||"").toLowerCase().includes(term))));
    $("local-summary").hidden = !["local","all"].includes(selected);
    $("member-total").textContent = loading ? "조회 중…" : `검색 ${filtered.length.toLocaleString("ko-KR")}명 · 표시 ${Math.min(filtered.length,visible).toLocaleString("ko-KR")}명`;
    $("member-more").hidden = filtered.length <= visible;
    const expanded = new Set([...$("member-body").querySelectorAll("details[open]")].map(d=>d.dataset.uid));
    $("member-body").innerHTML = filtered.slice(0,visible).map(r => {
      const local = r.kind === "local", detail = details.get(r.uid), label = escapeHtml(r.label || r.email || "이름 미등록");
      const career = local ? "이 브라우저에만 저장" : detail?.text ? escapeHtml(detail.text) : detail?.error ? "조회 실패" : detail?.text === "" ? "저장 없음" : "조회 중…";
      return `<tr>${cell("이용자",`<strong>${label}</strong>${r.email && r.label && r.email !== r.label ? `<small>${escapeHtml(r.email)}</small>` : ""}`)}${cell("유형",`<span class="member-kind kind-${r.kind}">${memberLabels[r.kind]}</span>`)}${cell("커리어 / 구단",career)}${cell("접속",count(r.sessions))}${cell("완료 경기",count(r.matches))}${cell("최근 활동",escapeHtml(r.lastSeen))}${cell("상세",`<details class="member-detail" data-uid="${escapeHtml(r.uid)}"${expanded.has(r.uid)?" open":""}><summary>보기</summary><div><small>이용 ID</small><code>${escapeHtml(r.uid)}</code><small>${local ? "최초 집계" : "가입일"}</small><span>${escapeHtml(r.created)}</span>${r.status ? `<small>상태</small>${escapeHtml(r.status)}` : ""}${local ? "" : `<button type="button" class="table-button row-button" data-career-uid="${escapeHtml(r.uid)}">커리어 보기</button>`}</div></details>`)}</tr>`;
    }).join("") || `<tr><td colspan="7" class="empty-row">${loading ? "불러오는 중…" : !usersOk && selected !== "local" || !localsOk && selected === "local" ? "조회 상태를 확인해 주세요." : "표시할 이용자가 없습니다."}</td></tr>`;
    // Only the visible page's cloud manifests are read, never saved career parts.
    for (const r of filtered.slice(0,visible)) if (r.kind !== "local" && !details.has(r.uid)) {
      details.set(r.uid, { pending: true });
      getDocsFromServer(collection(db,"users",r.uid,"careers")).then(result => {
        if (!current()) return;
        const text = result.docs.map(s=>{const d=s.data();return [d.manager,d.clubId].filter(Boolean).join(" · ")}).filter(Boolean).join(" / ");
        details.set(r.uid,{text}); render();
      }).catch(()=>{if(current()){details.set(r.uid,{error:true});render()}});
    }
  }
  root.querySelectorAll("[data-kind]").forEach(button=>button.addEventListener("click",()=>{selected=button.dataset.kind;visible=PAGE_SIZE;root.querySelectorAll("[data-kind]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));render()}));
  $("member-search").addEventListener("input",()=>{visible=PAGE_SIZE;render()});
  $("member-more").addEventListener("click",()=>{visible+=PAGE_SIZE;render()});
  $("member-refresh").addEventListener("click",()=>renderView("members"));
  $("member-body").addEventListener("click",event=>{const button=event.target.closest("[data-career-uid]");if(button&&current())renderView("careers",button.dataset.careerUid)});
  render();
  Promise.allSettled([scanCollection(collection(db,"users"),current),scanCollection(collection(db,"localActivity"),current)]).then(([users,locals])=>{
    if(!current())return;
    usersOk=users.status==="fulfilled"; localsOk=locals.status==="fulfilled";
    const userDocs=usersOk?users.value:[],localDocs=localsOk?locals.value:[];
    rows=[...userDocs.map(memberRow),...localDocs.map(localRow)];
    summary=summarize(userDocs.map(s=>s.data()),localDocs.map(s=>s.data()));
    metric("count-member",usersOk?summary.member:null);metric("count-test",usersOk?summary.test:null);
    metric("count-local",usersOk&&localsOk?summary.local+summary.legacy:null);metric("count-all",usersOk&&localsOk?rows.length:null);
    metric("local-sessions",localsOk?summary.sessions:null);metric("local-matches",localsOk?summary.matches:null);
    const errors=[!usersOk&&"회원 조회 실패",!localsOk&&"로컬 통계 조회 실패 · 익명 인증과 Firestore 규칙 게시 여부를 확인하세요."].filter(Boolean);
    $("member-status").hidden=!errors.length;$("member-status").textContent=errors.join(" / ");
    loading=false;render();
  });
}

const viewMeta = {
  overview: ["대시보드", "운영 현황"],
  members: ["회원 관리", "회원 계정과 이용 상태"],
  careers: ["커리어 관리", "감독 및 구단 저장 데이터"],
  data: ["게임 데이터", "리그·구단·선수 데이터"],
  operations: ["게임 운영", "보상·이벤트·서비스 설정"],
  logs: ["운영 로그", "관리자 작업 및 시스템 기록"]
};
function renderView(view, uid = "") {
  if (!verifiedUid || auth.currentUser?.uid !== verifiedUid) return;
  viewVersion++;
  listState = null;
  const [title, subtitle] = viewMeta[view] || viewMeta.overview;
  $("page-title").textContent = title;
  document.querySelectorAll("[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === view));
  $("overview-view").hidden = view !== "overview";
  $("module-view").hidden = view === "overview";
  if (view === "overview") return;
  if (view === "members" || view === "careers") {
    $("module-view").innerHTML = '<div class="welcome-row"><div><h2>' + title + '</h2><p>' + subtitle + '</p></div></div>';
    if(view === "members") openMembers(); else openList(view, uid);
    return;
  }
  if (view === "data") {
    const version = viewVersion;
    const uid = verifiedUid;
    const current = () => version === viewVersion && verifiedUid === uid && auth.currentUser?.uid === uid;
    $("module-view").innerHTML = '<div class="welcome-row"><div><h2>게임 데이터</h2><p>리그·구단·선수·선수팩 원본 조회</p></div></div><div id="game-data-root"><section class="panel" role="status">데이터 모듈 불러오는 중…</section></div>';
    const container = $("game-data-root");
    import("./game-data.js?v=20261225-1").then(module => {
      if (current()) module.mountGameData(container, current);
    }).catch(error => {
      if (!current()) return;
      container.innerHTML = '<section class="panel"><p role="alert">데이터 모듈을 불러오지 못했습니다.</p><button type="button" class="table-button">다시 시도</button></section>';
      container.querySelector("button").addEventListener("click", () => renderView("data"));
      console.warn("Game data module unavailable:", error);
    });
    return;
  }
  const descriptions = {
    operations: "경기 보상, 선수팩 확률, 이벤트 및 점검 공지를 관리합니다. 확률 변경은 서버 측 검증과 변경 이력을 함께 적용합니다.",
    logs: "관리자 권한 변경, 회원 조치, 커리어 삭제·복구, 재화 지급 등 주요 운영 이력을 기록합니다."
  };
  $("module-view").innerHTML = '<div class="welcome-row"><div><p class="eyebrow">FORZA ELEVEN / '+view.toUpperCase()+'</p><h2>'+title+'</h2><p>'+subtitle+'</p></div></div><section class="panel"><p class="eyebrow">MODULE PREPARATION</p><h3>'+title+' 모듈</h3><p style="color:#91a5bb;line-height:1.9">'+descriptions[view]+'</p><div style="margin-top:20px;padding:14px;border:1px solid #344c64;background:#10243a;color:#a9c0d4;font-size:12px">보안 우선 단계: 관리자 권한 및 Firestore 규칙에 따라 실제 데이터 작업을 활성화합니다.</div></section>';
}
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => renderView(button.dataset.view)));
$("login-form").addEventListener("submit", async event => {
  event.preventDefault();
  message.textContent = "";
  const button = event.currentTarget.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "확인 중…";
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
    // onAuthStateChanged checks the protected Firestore admin record.
  } catch (error) {
    message.textContent = friendlyError(error);
  } finally {
    button.disabled = false;
    button.textContent = "로그인";
  }
});
async function logout() { verifiedUid = null; listState = null; viewVersion++; $("module-view").replaceChildren(); showScreen("login"); await signOut(auth); }
$("logout-button").addEventListener("click", logout);
$("denied-logout").addEventListener("click", logout);
$("mobile-logout")?.addEventListener("click", logout);
let authVersion = 0;
onAuthStateChanged(auth, async user => {
  const version = ++authVersion;
  verifiedUid = null;
  listState = null;
  viewVersion++;
  $("module-view").replaceChildren();
  for(const id of ["metric-members","metric-tests","metric-local","metric-sessions","metric-matches","metric-careers"]) metric(id,null);
  showScreen("login");
  if (!user) return;
  try {
    const allowed = await verifyAdmin(user);
    if (version !== authVersion || auth.currentUser?.uid !== user.uid) return;
    if (!allowed) {
      $("denied-message").textContent = "이 계정에는 FORZA ELEVEN 관리자 권한이 부여되어 있지 않습니다.";
      showScreen("denied");
      return;
    }
    verifiedUid = user.uid;
    $("admin-email").textContent = user.email || "관리자 계정";
    showScreen("workspace");
    renderView("overview");
    await loadOverview();
  } catch (error) {
    if (version !== authVersion || auth.currentUser?.uid !== user.uid) return;
    console.error("Admin access verification failed:", error);
    $("denied-message").textContent = error.code === "permission-denied"
      ? "로그인은 성공했지만 Firestore 관리자 문서를 읽지 못했습니다. 권한 규칙을 확인해 주세요."
      : "로그인은 성공했지만 관리자 권한 확인에 실패했습니다. 네트워크를 확인하고 다시 로그인해 주세요.";
    showScreen("denied");
  }
});
$("today-label").textContent = new Intl.DateTimeFormat("ko-KR", {year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()).replaceAll(". ","/").replace(".","");
