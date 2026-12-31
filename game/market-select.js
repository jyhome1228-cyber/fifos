"use strict";
(function(root){
 // Keep the native select as the sole form value, with a keyboard-accessible
 // listbox overlay on browsers that would otherwise show an OS-specific menu.
 const controls=new WeakMap();
 let open=null,serial=0;
 function sync(panel){
  if(!panel)return;
  for(const select of panel.querySelectorAll(".scout-query select")){
   let c=controls.get(select);
   if(!c){
    const button=document.createElement("button");
    button.type="button";button.className="fe-market-select";
    button.setAttribute("role","combobox");button.setAttribute("aria-haspopup","listbox");
    button.setAttribute("aria-expanded","false");button.setAttribute("aria-label",select.getAttribute("aria-label")||select.name);
    const label=document.createElement("span");label.className="fe-market-select-value";
    const arrow=document.createElement("span");arrow.className="fe-market-select-chevron";arrow.setAttribute("aria-hidden","true");
    button.append(label,arrow);select.after(button);
    select.classList.add("fe-market-select-native");select.tabIndex=-1;select.setAttribute("aria-hidden","true");
    c={select,button,label,id:"fe-market-options-"+(++serial),active:-1};
    controls.set(select,c);
    button.addEventListener("click",()=>open?.c===c?close(true):show(c));
    button.addEventListener("keydown",event=>keys(event,c));
   }
   const value=select.selectedOptions[0]?.textContent||"";if(c.label.textContent!==value)c.label.textContent=value;
   c.button.disabled=select.disabled;
  }
 }
 function close(focus=false){
  if(!open)return;
  const {c,list}=open;open=null;
  c.button.setAttribute("aria-expanded","false");c.button.removeAttribute("aria-controls");c.button.removeAttribute("aria-activedescendant");
  if(typeof list.hidePopover==="function"&&list.matches(":popover-open"))list.hidePopover();
  list.remove();
  if(focus&&c.button.isConnected)c.button.focus({preventScroll:true});
 }
 function pos(){
  if(!open)return;
  const {c,list}=open;
  if(!c.button.isConnected||!c.button.getClientRects().length)return close();
  const r=c.button.getBoundingClientRect(),v=root.visualViewport;
  const vw=v?.width||innerWidth,vh=v?.height||innerHeight,left=v?.offsetLeft||0,top=v?.offsetTop||0;
  const below=top+vh-r.bottom-8,above=r.top-top-8;
  const upward=below<Math.min(240,list.scrollHeight)&&above>below;
  const height=Math.min(280,Math.max(48,upward?above:below));
  const width=Math.min(Math.max(r.width,148),vw-16);
  Object.assign(list.style,{left:Math.max(left+8,Math.min(r.left,left+vw-width-8))+"px",width:width+"px",maxHeight:height+"px",
   top:upward?"auto":Math.min(r.bottom+4,top+vh-48)+"px",bottom:upward?innerHeight-r.top+4+"px":"auto"});
 }
 function activate(c,index){
  if(!open||open.c!==c)return;
  const options=[...c.select.options],n=options.length;
  index=Math.max(0,Math.min(n-1,index));
  if(options[index]?.disabled)return;
  c.active=index;
  const rows=open.list.children;
  for(let i=0;i<rows.length;i++)rows[i].classList.toggle("active",i===index);
  const active=rows[index];if(active){
   c.button.setAttribute("aria-activedescendant",active.id);
   if(active.offsetTop<open.list.scrollTop)open.list.scrollTop=active.offsetTop;
   else if(active.offsetTop+active.offsetHeight>open.list.scrollTop+open.list.clientHeight)open.list.scrollTop=active.offsetTop+active.offsetHeight-open.list.clientHeight;
  }
 }
 function show(c){
  close();if(c.select.disabled)return;
  const list=document.createElement("div");list.className="fe-market-options";list.id=c.id;list.setAttribute("role","listbox");
  list.setAttribute("aria-label",c.button.getAttribute("aria-label"));
  for(const [i,option] of [...c.select.options].entries()){
   const row=document.createElement("div");row.className="fe-market-option";row.id=c.id+"-"+i;row.setAttribute("role","option");row.setAttribute("aria-selected",String(option.selected));
   if(option.disabled)row.setAttribute("aria-disabled","true");
   const label=document.createElement("span");label.textContent=option.textContent;
   const mark=document.createElement("span");mark.className="fe-market-option-check";mark.setAttribute("aria-hidden","true");mark.textContent=option.selected?"✓":"";
   row.append(label,mark);row.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse")e.preventDefault();});row.addEventListener("click",()=>choose(c,i));
   row.addEventListener("pointermove",e=>{if(e.pointerType==="mouse")activate(c,i);});
   list.append(row);
  }
  document.body.append(list);open={c,list};
  c.button.setAttribute("aria-expanded","true");c.button.setAttribute("aria-controls",c.id);
  if(typeof list.showPopover==="function"){list.setAttribute("popover","manual");list.showPopover();}
  pos();activate(c,c.select.selectedIndex);
 }
 function choose(c,index){
  const option=c.select.options[index];if(!option||option.disabled)return;
  const changed=c.select.selectedIndex!==index;c.select.selectedIndex=index;c.label.textContent=option.textContent;close(true);
  if(changed){c.select.dispatchEvent(new Event("input",{bubbles:true}));c.select.dispatchEvent(new Event("change",{bubbles:true}));}
 }
 function keys(event,c){
  const k=event.key;
  if(k==="Escape"&&open?.c===c){event.preventDefault();event.stopPropagation();close(true);return;}
  if(k==="Tab"){close();return;}
  if(!["ArrowDown","ArrowUp","Home","End","Enter"," "].includes(k))return;
  event.preventDefault();
  if(open?.c!==c){show(c);return;}
  if(k==="Enter"||k===" "){choose(c,c.active);return;}
  const n=c.select.options.length,step=k==="ArrowUp"||k==="End"?-1:1;
  let i=k==="Home"?0:k==="End"?n-1:c.active+step;
  while(i>=0&&i<n&&c.select.options[i].disabled)i+=step;
  if(i>=0&&i<n)activate(c,i);
 }
 document.addEventListener("pointerdown",e=>{if(open&&!open.list.contains(e.target)&&!open.c.button.contains(e.target))close();},true);
 document.addEventListener("focusin",e=>{if(open&&!open.list.contains(e.target)&&open.c.button!==e.target)close();});
 document.addEventListener("reset",e=>{if(e.target.matches(".scout-query"))requestAnimationFrame(()=>sync(e.target.closest(".scout")));});
 root.addEventListener("resize",pos);root.addEventListener("scroll",e=>{if(open&&!open.list.contains(e.target))pos();},true);
 root.visualViewport?.addEventListener("resize",pos);root.visualViewport?.addEventListener("scroll",pos);
 const app=document.getElementById("game-app");
 if(app)new MutationObserver(()=>{if(open&&!open.c.button.isConnected)close();for(const panel of app.querySelectorAll(".scout"))sync(panel);}).observe(app,{childList:true,subtree:true});
 root.ForzaMarketSelect={sync,close};
})(globalThis);
