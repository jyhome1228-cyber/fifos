(() => {
  "use strict";
  const app = document.getElementById("game-app");
  if (!app) return;
  let page, current, shopTab, query, limit, selection;
  function element(tag, cls, text) {
    const node = document.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function button(text, cls, onClick) {
    const b = element("button",cls,text);
    b.type = "button";
    b.onclick = e => {e.stopPropagation();onClick();};
    return b;
  }
  function tabs(label, names, active, update) {
    const nav = element("div","ct-tabs");
    nav.setAttribute("role","group");
    nav.setAttribute("aria-label",label);
    function activate(index) {
      [...nav.children].forEach((b,i) => b.setAttribute("aria-pressed",String(index === i)));
      update(index);
    }
    names.forEach((name,i) => nav.append(button(name,"",()=>activate(i))));
    activate(active);
    return nav;
  }
  function home(root) {
    const game = root.querySelector(".hub-match");
    if (!game) return;
    const shortcuts = element("nav","ct-shortcuts");
    shortcuts.setAttribute("aria-label","구단 바로가기");
    for (const [tab,name] of [["lineup","선발·전술"],["packs","선수팩"],["cards","카드관리"],["upgrade","강화"]]) {
      const link = element("button","",name);
      link.type = "button";
      link.dataset.tab = tab;
      shortcuts.append(link);
    }
    game.after(shortcuts);
    const ref = game.querySelector(".referee-panel");
    if (ref) {
      const toggle = button("배정 심판","ct-officials",()=>{
        const closed = ref.toggleAttribute("data-small-hide");
        toggle.setAttribute("aria-expanded",String(!closed));
      });
      toggle.setAttribute("aria-expanded","false");
      ref.setAttribute("data-small-hide","");
      ref.before(toggle);
    }
    const grid = root.querySelector(".hub-insight-grid");
    if (grid?.children.length===3) {
      const items = [...grid.children];
      const nav = tabs("구단 현황",["주요 선수","최근 경기","리그 순위"],0,
        index=>items.forEach((item,i)=>item.toggleAttribute("data-small-hide",index!==i)));
      nav.classList.add("ct-small");
      grid.before(nav);
    }
  }
  function shop(root) {
    const lists = [...root.querySelectorAll(".pack-offers")];
    if (lists.length!==2 || !root.querySelector("[data-inventory]")) return;
    const offers = [...root.querySelectorAll(".pack-offer")];
    const total = offers.reduce((sum,row)=>sum+Number(row.dataset.inventory),0);
    shopTab ??= total ? 2 : 0;
    const empty = element("p","ct-empty","보유한 팩을 모두 열었습니다. 티켓 선수팩 또는 EP 상점에서 다른 팩을 확인하세요.");
    lists[1].after(empty);
    const nav = tabs("선수팩 보기",["티켓 선수팩","EP 상점","보유 팩 "+total],shopTab,index=>{
      shopTab = index;
      empty.hidden = index!==2 || total>0;
      offers.forEach(row=>row.toggleAttribute("data-ct-hide",index===2 && !Number(row.dataset.inventory)));
      lists.forEach((list,i)=>{
        const hide = index===2 ? !list.querySelector(".pack-offer:not([data-ct-hide])") : index!==i;
        list.toggleAttribute("data-ct-hide",hide);
        list.previousElementSibling.toggleAttribute("data-ct-hide",hide || index!==2);
      });
    });
    nav.lastElementChild.disabled = !total && shopTab!==2;
    lists[0].previousElementSibling.before(nav);
  }
  // Both selectors delegate to existing game controls. The original transaction
  // confirmations and player IDs remain the only route to a paid action.
  function picker(list, items, label, name) {
    if (!items.length) return;
    const select = element("select","ct-picker");
    select.setAttribute("aria-label",label);
    items.forEach((item,i)=>select.add(new Option(name(item),String(i),false,item.matches(".active,[aria-pressed=true]"))));
    select.onchange = ()=>items[select.selectedIndex].click();
    list.before(select);
    list.setAttribute("data-small-hide","");
  }
  function upgrade(root) {
    const list = root.querySelector(".upgrade-roster-list");
    if (!list) return;
    const items = [...list.querySelectorAll("[data-upgrade-player]")];
    if (!items.length) return;
    const picker = list.parentElement;
    const heading = root.querySelector(".upgrade-roster .competition-head");
    const dialog = element("dialog","us-select-dialog");
    dialog.setAttribute("aria-label","강화 대상 선택");
    const header = element("header","");
    const title = element("strong","","강화 대상 선택");
    const close = button("닫기","",()=>dialog.close());
    header.append(title,close);
    const search = element("input","us-search");
    search.type = "search";
    search.placeholder = "선수명 또는 포지션";
    search.setAttribute("aria-label","강화 대상 검색");
    search.autocomplete = "off";
    const empty = element("p","us-no-match","일치하는 선수가 없습니다.");
    empty.hidden = true;
    const keywords = items.map(row=>[row.querySelector("strong").textContent,row.querySelector("small").textContent.split(" · ")[0]].join(" ").toLowerCase());
    function filter(){
      const terms = search.value.toLowerCase().trim().split(/\s+/);
      let total=0;
      items.forEach((row,i)=>{
        const match=terms.every(t=>keywords[i].includes(t));
        if(match)total++;
        row.toggleAttribute("data-ct-hide",!match);
      });
      empty.hidden = !!total;
      list.scrollTop=0;
    }
    function center(){
      const active=list.querySelector(".active");
      if(!active||!list.clientHeight)return;
      const rowHeight=active.offsetHeight;
      const before=Math.floor((list.clientHeight/rowHeight-1)/2);
      list.scrollTop+=active.getBoundingClientRect().top-list.getBoundingClientRect().top-Math.max(0,before)*rowHeight;
    }
    search.oninput=filter;
    const open = button("","us-choose",()=>{
      // Move the existing rows so that player IDs, selection and handlers stay in sync.
      dialog.append(search,list,empty);
      dialog.showModal();
      close.focus({preventScroll:true});
      center();
    });
    open.setAttribute("aria-haspopup","dialog");
    open.append(element("span","","선수 선택"));
    const count=element("b","");
    open.append(count);
    function sync(item){
      count.textContent=(items.indexOf(item)+1)+" / "+items.length;
    }
    sync(list.querySelector(".active"));
    dialog.append(header);
    heading.append(search);
    list.after(empty);
    list.before(open);
    picker.append(dialog);
    dialog.onclose=()=>{
      search.value="";
      filter();
      heading.append(search);
      open.after(list,empty);
      center();
    };
    list.addEventListener("click",e=>{
      const item=e.target.closest("[data-upgrade-player]");
      if(!item)return;
      sync(item);
      if(dialog.open)dialog.close();
    });
    center();
  }
  function collection(root) {
    const filters = root.querySelector(".pack-class-filters");
    const grid = root.querySelector(".pack-collection-grid");
    if (!filters || !grid) return;
    picker(filters,[...filters.querySelectorAll("[data-pack-filter]")],"카드 등급",b=>b.textContent);
    const rows = [...grid.querySelectorAll("[data-search]")];
    if (!rows.length) return;
    const panel = element("div","ct-search");
    const input = element("input","");
    input.type = "search";
    input.placeholder = "선수명, 포지션, OVR 검색";
    input.setAttribute("aria-label","선수명, 포지션, OVR 검색");
    input.value = query;
    const count = element("span","");
    count.setAttribute("role","status");
    const empty = element("p","ct-empty","검색 결과가 없습니다. 선수명이나 등급을 확인하세요.");
    const more = button("","ct-more",()=>{
      const previous = limit;
      limit += 24;
      filter();
      grid.querySelectorAll("[data-search]:not([data-ct-hide])")[previous]?.focus();
    });
    panel.append(input,count);
    grid.before(panel,empty);
    grid.after(more);
    const normalize = s=>s.toLowerCase().normalize("NFC").replace(/\s+/g,"");
    const keywords = rows.map(row=>normalize(row.dataset.search));
    function filter() {
      const terms = query.trim().split(/\s+/).map(normalize);
      let found = 0;
      rows.forEach((row,i)=>{
        const hit = terms.every(t=>keywords[i].includes(t));
        if (hit) found++;
        row.toggleAttribute("data-ct-hide",!hit || found>limit);
      });
      count.textContent = found+"명";
      empty.hidden = !!found;
      grid.toggleAttribute("data-ct-hide",!found);
      more.hidden = found<=limit;
      more.textContent = "더 보기  "+Math.min(limit,found)+" / "+found;
    }
    input.oninput = ()=>{query=input.value;limit=24;filter();};
    filter();
  }
  function mount() {
    const root = app.querySelector(".career-hub,.menu-packs,.menu-upgrade,.menu-cards");
    if (!root) {current=null;page=null;return;}
    if (root===current) return;
    current=root;
    const next = root.className;
    if (page!==next) {shopTab=null;selection=null;query="";limit=24;page=next;}
    if (root.matches(".career-hub")) home(root);
    if (root.matches(".menu-upgrade")) upgrade(root);
    if (root.matches(".menu-packs")) shop(root);
    if (root.matches(".menu-cards")) {
      const box = root.querySelector(".pack-workspace .pack-collection");
      if (box) {
        const mode = box.querySelector("[data-pack-mode].active")?.dataset.packMode;
        if (mode!==selection) {selection=mode;query="";limit=24;}
        collection(box);
      }
    }
  }
  new MutationObserver(mount).observe(app,{childList:true});
  mount();
})();
