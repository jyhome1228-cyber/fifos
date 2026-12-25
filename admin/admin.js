import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, collectionGroup, doc, getDocFromServer, getCountFromServer } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
  $("connection-status").textContent = "연결됨";
  $("auth-state").textContent = "인증 연결됨";
  $("db-state").textContent = "조회 대기";
  try {
    const usersCount = await getCountFromServer(collection(db, "users"));
    $("metric-members").textContent = usersCount.data().count.toLocaleString("ko-KR");
    $("db-state").textContent = "연결됨";
    $("metric-careers").textContent = "—";
    // Career count is intentionally queried separately; it may require a collection-group index.
    try {
      const careersCount = await getCountFromServer(collectionGroup(db, "careers"));
      $("metric-careers").textContent = careersCount.data().count.toLocaleString("ko-KR");
    } catch (error) {
      console.info("Career aggregate is not available yet:", error.code || error.message);
    }
  } catch (error) {
    $("db-state").textContent = "규칙 확인 필요";
    $("metric-members").textContent = "—";
    console.warn("Admin overview read blocked:", error);
  }
}
const viewMeta = {
  overview: ["대시보드", "운영 현황"],
  members: ["회원 관리", "회원 계정과 이용 상태"],
  careers: ["커리어 관리", "감독 및 구단 저장 데이터"],
  data: ["게임 데이터", "리그·구단·선수 데이터"],
  operations: ["게임 운영", "보상·이벤트·서비스 설정"],
  logs: ["운영 로그", "관리자 작업 및 시스템 기록"]
};
function renderView(view) {
  const [title, subtitle] = viewMeta[view] || viewMeta.overview;
  $("page-title").textContent = title;
  document.querySelectorAll("[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === view));
  $("overview-view").hidden = view !== "overview";
  $("module-view").hidden = view === "overview";
  if (view === "overview") return;
  const descriptions = {
    members: "회원 검색, 계정 상태, 가입 유형, 가입일을 관리합니다. 실제 목록은 관리자 전용 Firestore 읽기 권한을 확인한 뒤 연결됩니다.",
    careers: "계정별 최대 3개 커리어, 감독명, 구단, 리그, 시즌 진행 상태를 조회합니다. 삭제 및 복구 작업은 서버 검증 기능 연결 후 활성화됩니다.",
    data: "5개국 12개 리그의 구단·선수·선수팩 기준 데이터를 확인합니다. 원본 게임 데이터는 운영 도구에서 안전하게 관리합니다.",
    operations: "경기 보상, 선수팩 확률, 강화 확률, 이벤트 및 점검 공지를 관리합니다. 확률 변경은 서버 측 검증과 변경 이력을 함께 적용합니다.",
    logs: "관리자 권한 변경, 회원 조치, 커리어 삭제·복구, 재화 지급 등 주요 운영 이력을 기록합니다."
  };
  $("module-view").innerHTML = '<div class="welcome-row"><div><p class="eyebrow">FIFOS / '+view.toUpperCase()+'</p><h2>'+title+'</h2><p>'+subtitle+'</p></div></div><section class="panel"><p class="eyebrow">MODULE PREPARATION</p><h3>'+title+' 모듈</h3><p style="color:#91a5bb;line-height:1.9">'+descriptions[view]+'</p><div style="margin-top:20px;padding:14px;border:1px solid #344c64;background:#10243a;color:#a9c0d4;font-size:12px">보안 우선 단계: 관리자 권한 및 Firestore 규칙에 따라 실제 데이터 작업을 활성화합니다.</div></section>';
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
async function logout() { await signOut(auth); showScreen("login"); }
$("logout-button").addEventListener("click", logout);
$("denied-logout").addEventListener("click", logout);
onAuthStateChanged(auth, async user => {
  if (!user) { showScreen("login"); return; }
  try {
    if (!(await verifyAdmin(user))) {
      $("denied-message").textContent = "이 계정에는 FIFOS 관리자 권한이 부여되어 있지 않습니다.";
      showScreen("denied");
      return;
    }
    $("admin-email").textContent = user.email || "관리자 계정";
    showScreen("workspace");
    renderView("overview");
    await loadOverview();
  } catch (error) {
    console.error("Admin access verification failed:", error);
    $("denied-message").textContent = error.code === "permission-denied"
      ? "로그인은 성공했지만 Firestore 관리자 문서를 읽지 못했습니다. 권한 규칙을 확인해 주세요."
      : "로그인은 성공했지만 관리자 권한 확인에 실패했습니다. 네트워크를 확인하고 다시 로그인해 주세요.";
    showScreen("denied");
  }
});
$("today-label").textContent = new Intl.DateTimeFormat("ko-KR", {year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()).replaceAll(". ","/").replace(".","");
