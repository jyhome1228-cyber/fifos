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
async function loadOverview() {
  const uid = verifiedUid;
  const current = () => !!uid && verifiedUid === uid && auth.currentUser?.uid === uid;
  $("connection-status").textContent = "연결됨";
  $("auth-state").textContent = "인증 연결됨";
  $("db-state").textContent = "조회 대기";
  const systemMetric = $("metric-system");
  if (systemMetric) { systemMetric.textContent = "확인 중"; systemMetric.classList.remove("warn"); }
  try {
    const usersCount = await getCountFromServer(collection(db, "users"));
    if (!current()) return;
    $("metric-members").textContent = usersCount.data().count.toLocaleString("ko-KR");
    $("db-state").textContent = "연결됨";
    if (systemMetric) systemMetric.textContent = "연결됨";
    $("metric-careers").textContent = "—";
    // Career count is intentionally queried separately; it may require a collection-group index.
    try {
      const careersCount = await getCountFromServer(collectionGroup(db, "careers"));
      if (!current()) return;
      $("metric-careers").textContent = careersCount.data().count.toLocaleString("ko-KR");
    } catch (error) {
      console.info("Career aggregate is not available yet:", error.code || error.message);
    }
  } catch (error) {
    if (!current()) return;
    $("db-state").textContent = error.code === "permission-denied" ? "조회 권한 없음" : "조회 실패";
    $("metric-members").textContent = "—";
    if (systemMetric) { systemMetric.textContent = "조회 확인 필요"; systemMetric.classList.add("warn"); }
    console.warn("Admin overview read blocked:", error);
  }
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
  const d = snap.data() || {};
  const type = d.isAnonymous === true || d.providerId === "anonymous" ? "게스트" : scalar(d.providerId, d.provider, d.authType, d.email ? "이메일" : "");
  return { uid: snap.id, label: scalar(d.displayName, d.nickname, d.username, d.name), email: scalar(d.email), type, status: scalar(d.status, d.disabled === true ? "비활성" : ""), created: formatDate(d.createdAt || d.created), lastSeen: formatDate(d.lastSeenAt || d.lastLoginAt || d.updatedAt) };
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
    openList(view, uid);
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
    operations: "경기 보상, 선수팩 확률, 강화 확률, 이벤트 및 점검 공지를 관리합니다. 확률 변경은 서버 측 검증과 변경 이력을 함께 적용합니다.",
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
  $("metric-members").textContent = "—";
  $("metric-careers").textContent = "—";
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
