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

  function formation(list) {
    const buttons = [...list.querySelectorAll("button[data-formation]")];
    if (!buttons.length) return;
    const label = document.createElement("label");
    label.className = "mobile-play-formation";
    label.textContent = "포메이션";
    const select = document.createElement("select");
    buttons.forEach(b => select.add(new Option(b.dataset.formation, b.dataset.formation, false, b.classList.contains("active"))));
    select.onchange = () => {
      buttons[select.selectedIndex].click();
      app.querySelector(".mobile-play-formation select")?.focus({preventScroll:true});
    };
    label.append(select);
    list.before(label);
    show(list, false);
  }

  function live(layout) {
    const side = layout.querySelector(".broadcast-right");
    const analysis = layout.querySelector(".broadcast-analysis");
    if (!side || !analysis) return;
    const panels = ["command","feed","highlights","stats"].map(id => layout.querySelector("#broadcast-" + id));
    if (panels.some(p => !p)) return;
    const update = i => {
      show(side, i < 2);
      show(analysis, i >= 2);
      panels.forEach((p,j) => show(p, i === j));
    };
    controls(side, "경기 중계", ["감독 지시", "문자 중계", "주요 장면", "통계"], 0, update);
    update(0);
  }

  function mount() {
    for (const [selector, setup] of [
      [".menu-match, .postmatch-body", reports],
      [".squad-board-grid", squad],
      [".tac-formations", formation],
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
