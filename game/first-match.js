// First-match guidance is UI state only. Never write career, inventory or account data.
(() => {
  "use strict";
  const app = document.getElementById("game-app");
  const settings = document.getElementById("game-settings");
  const help = settings?.querySelector("nav");
  if (!app || !help || typeof state === "undefined") return;
  const replay = document.createElement("button");
  replay.type = "button";
  replay.className = "first-match-replay";
  replay.hidden = true;
  replay.innerHTML = "첫 경기 안내<small>처음부터 보기</small>";
  help.prepend(replay);

  const memory = new Map();
  const key = c => "forza.firstMatch.v1." + c.id;
  function save(c, step) {
    const value = step ? JSON.stringify([step,c.season,c.round]) : "";
    memory.set(key(c),value);
    try {
      if (value) localStorage.setItem(key(c),value);
      else localStorage.removeItem(key(c));
    } catch { /* Continue within this session if browser storage is unavailable. */ }
  }
  function progress(c) {
    let value = memory.get(key(c));
    try { value ??= localStorage.getItem(key(c)); } catch {}
    if (!value) return 0;
    try {
      const [step,season,round] = JSON.parse(value);
      if (season === c.season && round === c.round && [1,2,3].includes(step)) return step;
    } catch {}
    save(c,0);
    return 0;
  }

  // Only a successful first appointment can opt a career in automatically.
  let creating = false;
  app.addEventListener("click", e => {
    if (state.page === "wizard" && e.target.closest('[data-action="start"]')) {
      creating = !window.FIFOSOnboardingMissions && !saves.length && !state.storageError;
    }
  },true);

  replay.onclick = () => {
    if (state.page !== "dashboard") return;
    save(state.career,1);
    settings.close();
    app.querySelector('.career-nav [data-tab="overview"]').click();
    queueMicrotask(() => {
      const guide = app.querySelector(".first-match");
      guide?.scrollIntoView({block:"nearest"});
      guide?.focus({preventScroll:true});
    });
  };

  function panel(c, step, title, copy, action, target) {
    const box = document.createElement("section");
    box.className = "first-match";
    box.tabIndex = -1;
    box.setAttribute("aria-label","첫 경기 안내 " + step + "단계");
    box.innerHTML = '<div class="fm-heading"><b>첫 경기 안내</b><span>'+step+' / 3</span>'+
      '<i aria-hidden="true"><i style="width:'+step*100/3+'%"></i></i>'+
      '<button type="button" class="fm-skip">건너뛰기</button></div>'+
      '<div class="fm-body"><div><h2></h2><p></p></div></div>';
    box.querySelector("h2").textContent = title;
    box.querySelector("p").textContent = copy;
    if (action) {
      const next = document.createElement("button");
      next.type = "button";
      next.dataset.tab = target;
      next.className = "fm-next";
      next.textContent = action;
      box.lastElementChild.append(next);
    }
    box.querySelector(".fm-skip").onclick = event => {
      event.stopPropagation();
      save(c,0);
      box.remove();
      app.querySelector('.career-nav [aria-current="page"]')?.focus({preventScroll:true});
    };
    return box;
  }

  let last;
  function update() {
    if (last === app.firstElementChild) return;
    last = app.firstElementChild;
    const c = state.career;
    const dashboard = state.page === "dashboard" && !!c;
    replay.hidden = !dashboard || !!c.completedSeason;
    if (creating) {
      creating = false;
      if (dashboard && (accountMode === "local" || c.welcomeBundle === 1)) save(c,1);
    }
    if (!c) return;
    if (state.page === "postmatch") {
      // The match has already advanced the round. Finish even on a direct kickoff.
      let active = memory.get(key(c));
      try { active ??= localStorage.getItem(key(c)); } catch {}
      if (active) {
        save(c,0);
        const info = app.querySelector(".postmatch-actions span");
        if (info) info.textContent = "경기 저장 완료 · ‘다음으로’를 눌러 홈으로 돌아가세요.";
      }
      return;
    }
    if (!dashboard) return;
    const step = progress(c);
    if (!step) return;
    if (state.tab === "overview") {
      const greeting = app.querySelector(".hub-greeting");
      if (!greeting) return;
      const ready = step === 3 && !state.lineupDirty;
      const first = c.round === 1 && !c.seasonCarry;
      const bonus = first && c.welcomeBundle === 1 && step === 1 ?
        "가입 선물은 티켓 50장과 선수팩 7종 각 2개입니다. 시작 자금은 1,000 EP입니다. " : "";
      greeting.after(panel(c,step,ready ? "경기 준비를 이어가세요" : step === 2 ? "선발 명단을 이어서 확인하세요" : first ? "첫 경기에서 뛸 11명을 확인하세요" : "다음 경기에서 뛸 11명을 확인하세요",
        ready ? "상대와 전술을 확인하고 경기 시작을 누르세요." :
        bonus + (first ? "기본 선발이 준비돼 있어요. 선수팩을 열지 않아도 경기를 시작할 수 있습니다." : "선발 명단과 포메이션을 확인하고 경기 준비로 이동하세요."),
        ready ? "경기 준비로" : "선발 명단 확인",ready ? "match" : "lineup"));
    } else if (state.tab === "lineup") {
      const formation = app.querySelector(".tac-formation-section");
      if (!formation) return;
      save(c,2);
      formation.before(panel(c,2,"선발과 포메이션을 확인하세요",
        state.lineupDirty ? "변경 사항이 저장되지 않았습니다. 명단과 저장 상태를 확인해 주세요." :
        "선수 배치가 고민되면 ‘자동 최적 배치’를 눌러 보세요. 지금 명단 그대로 진행해도 됩니다.",
        state.lineupDirty ? "" : "경기 준비로","match"));
    } else if (state.tab === "match" && !state.reportRound) {
      const fixture = app.querySelector(".prep-fixture");
      if (!fixture) return;
      save(c,3);
      const quick = fixture.querySelector('[data-action="quick-sim"]');
      fixture.after(panel(c,3,"‘경기 시작’을 누르고 킥오프까지 진행하세요",
        "중계 중 ‘감독 지시’에서 전술을 바꾸거나 선수를 교체할 수 있습니다." +
        (!quick ? "" : quick.closest(".fe-quick")?.dataset.restricted === "true" ? " 이 대회는 퀵매치를 사용할 수 없어 직접 경기해야 합니다." : quick.disabled ? " 직접 경기를 마치면 퀵매치가 2회 충전됩니다." : " 결과만 보려면 퀵매치를 선택하세요.")));
    }
  }
  new MutationObserver(update).observe(app,{childList:true});
  update();
})();
