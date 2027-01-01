(() => {
  "use strict";
  const app = document.getElementById("game-app");
  if (!app) return;
  const mounted = new WeakSet();
  const show = (node, visible) => node?.toggleAttribute("data-mobile-off", !visible);

  function controls(anchor, title, labels, index, change) {
    const nav = document.createElement("div");
    nav.className = "mobile-play-nav";
    nav.setAttribute("role", "group");
    nav.setAttribute("aria-label", title);
    const buttons = labels.map((label, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", event => {
        event.stopPropagation();
        select(i);
        change(i);
      });
      nav.append(button);
      return button;
    });
    function select(i) {
      buttons.forEach((b,j) => b.setAttribute("aria-pressed", String(i === j)));
    }
    select(index);
    anchor.before(nav);
    return nav;
  }

  function collapse(panel, title) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mobile-play-toggle";
    button.textContent = title;
    const expand = open => {
      show(panel, open);
      button.setAttribute("aria-expanded", String(open));
    };
    expand(false);
    button.onclick = e => {
      e.stopPropagation();
      expand(button.getAttribute("aria-expanded") !== "true");
    };
    panel.before(button);
  }

  function reports(root) {
    const prep = root.querySelector(".match-prep");
    const summary = root.querySelector(".result-fulltime");
    const detail = root.querySelector(".result-match-details");
    const ratings = root.querySelector(".result-rating-panel");
    const round = root.querySelector(".round-results");
    root.querySelectorAll(".referee-panel").forEach(p => collapse(p, "심판진 정보"));
    if (!summary || !detail || !detail.querySelector(".result-highlights")) return;
    detail.querySelectorAll(".report-roles, .match-changes:not(details)").forEach(panel => {
      const title = panel.querySelector("h3")?.textContent || (panel.matches(".report-roles") ? "선수 역할" : "");
      if (title) collapse(panel, title);
    });
    let section = !prep || summary.compareDocumentPosition(prep) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : 0;
    let tab = 0;
    function update() {
      show(prep, section === 0);
      show(round, section === 2);
      show(nav, section === 1);
      show(summary, section === 1 && tab === 0);
      show(detail, section === 1 && (tab === 1 || tab === 2));
      for (const child of detail.children) show(child, child.matches(".result-highlights") ? tab === 2 : tab === 1);
      show(ratings, section === 1 && tab === 3);
    }
    const labels = ["요약", "통계", "주요 장면"];
    if (ratings) labels.push("평점");
    const nav = controls(summary, "경기 결과", labels, tab, i => { tab = i; update(); });
    if (prep) {
      const items = ["경기 준비", "경기 기록"];
      if (round) items.push("라운드 결과");
      controls(section ? nav : prep, "경기 보기", items, section, i => { section = i; update(); });
    }
    update();
  }

  function squad(grid) {
    const columns = [...grid.querySelectorAll(".squad-board-column")];
    if (!columns.length) return;
    const rows = columns.map(c => c.querySelectorAll("[data-squad-select]"));
    let selected = columns.findIndex(c => c.querySelector(".squad-board-row.selected"));
    if (selected < 0) selected = Math.max(0, rows.findIndex(r => r.length));
    const labels = columns.map((c,i) => c.querySelector("h3").textContent + " " + rows[i].length);
    const nav = controls(grid, "선수 명단", labels, selected, i => {
      if (selected === i) return;
      selected = i;
      columns.forEach((column, index) => show(column, index === selected));
      rows[i][0]?.click();
      nav.children[i].focus({preventScroll:true});
    });
    columns.forEach((c,i) => {
      show(c, selected === i);
      nav.children[i].dataset.boardDrop = c.querySelector("[data-board-group]").dataset.boardGroup;
      nav.children[i].disabled = !rows[i].length;
    });
    // A desktop selection must remain visible when the device rotates.
    grid.addEventListener("click", event => {
      const item=event.target.closest("[data-squad-select],[data-squad-choose]");
      if(!item)return;
      const index=columns.indexOf(item.closest(".squad-board-column"));
      if(index<0||index===selected)return;
      selected=index;
      columns.forEach((column,i)=>{
        show(column, i === selected);
        nav.children[i].setAttribute("aria-pressed",String(i===selected));
      });
    });
  }

  const narrow=window.matchMedia("(max-width:760px)");
  function syncLivePanel(layout,index,refresh) {
    const key=narrow.matches?["command","feed","highlights","stats"][index]:"";
    if (layout.dataset.livePanel===key) return;
    layout.dataset.livePanel=key;
    if (refresh) layout.dispatchEvent(new Event("forza-live-panel",{bubbles:true}));
  }
  narrow.addEventListener?.("change",()=>{
    const layout=app.querySelector(".broadcast-layout");
    if (!layout) return;
    const selected=layout.querySelector(".mobile-play-nav [aria-pressed=true]");
    if (selected) syncLivePanel(layout,[...selected.parentElement.children].indexOf(selected),true);
  });
  function live(layout) {
    const side = layout.querySelector(".broadcast-right");
    const analysis = layout.querySelector(".broadcast-analysis");
    if (!side || !analysis) return;
    const panels = ["command","feed","highlights","stats"].map(id => layout.querySelector("#broadcast-" + id));
    if (panels.some(p => !p)) return;
    const update = (i,refresh=true) => {
      show(side, i < 2);
      show(analysis, i >= 2);
      panels.forEach((p,j) => show(p, i === j));
      syncLivePanel(layout,i,refresh);
    };
    controls(side, "경기 중계", ["감독 지시", "문자 중계", "주요 장면", "통계"], 0, update);
    update(0,false);
  }

  // The dashboard reuses the shell across tabs and the content container
  // across lineup edits. Observe each replaceable boundary directly, including
  // the workspace where an IME search replaces only the squad desk.
  const dashboardUpdates = new MutationObserver(mount);
  let boundaries = [];
  function mount() {
    const shell = app.querySelector(".career-shell");
    const content = shell?.querySelector(".career-content");
    const workspace = content?.querySelector(".squad-board-workspace");
    const next = [shell, content, workspace].filter(Boolean);
    if (next.length !== boundaries.length || next.some((node,i) => node !== boundaries[i])) {
      dashboardUpdates.disconnect();
      boundaries = next;
      for (const node of boundaries) dashboardUpdates.observe(node, {childList:true});
    }
    for (const [selector, setup] of [
      [".menu-match, .postmatch-body", reports],
      [".squad-board-grid", squad],
      [".broadcast-layout", live]
    ]) {
      const node = app.querySelector(selector);
      if (!node || mounted.has(node)) continue;
      mounted.add(node);
      setup(node);
    }
  }
  new MutationObserver(mount).observe(app, {childList:true});
  mount();
})();
