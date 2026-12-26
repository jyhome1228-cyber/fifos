/* Client enhancement only: all articles remain accessible without JavaScript. */
"use strict";
(()=>{
 const controls=document.querySelector(".mag-controls");
 if(!controls)return;
 const categories=[...controls.querySelectorAll("[data-mag-category]")],items=[...document.querySelectorAll("[data-mag-item]")],input=document.getElementById("mag-search"),count=document.getElementById("mag-result"),empty=document.querySelector(".mag-empty"),reset=empty.querySelector("[data-mag-reset]");
 const categorySet=new Set(categories.map(b=>b.dataset.magCategory));
 const normalize=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLocaleLowerCase("ko").replace(/\s+/g," ").trim();
 const index=items.map(a=>({a,category:a.dataset.category,text:normalize([a.querySelector(".mag-category")?.textContent,a.querySelector("h2")?.textContent,a.querySelector("p")?.textContent,a.dataset.keywords].join(" "))}));
 let category="all";
 function readURL(){
  const params=new URL(location.href).searchParams,requested=params.get("category");category=categorySet.has(requested)?requested:"all";input.value=(params.get("q")||"").slice(0,120);
 }
 function syncURL(){
  const url=new URL(location.href),q=input.value.trim();
  if(category==="all")url.searchParams.delete("category");else url.searchParams.set("category",category);
  if(q)url.searchParams.set("q",q);else url.searchParams.delete("q");
  if(url.href!==location.href)history.replaceState(null,"",url);
 }
 function render(write=false){
  const tokens=normalize(input.value).split(" ").filter(Boolean);
  let n=0;
  for(const {a,category:key,text} of index){const visible=(category==="all"||key===category)&&tokens.every(t=>text.includes(t));a.hidden=!visible;if(visible)n++;}
  categories.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.magCategory===category)));
  count.textContent=n+"편";empty.hidden=n!==0;
  const grid=document.querySelector(".mag-index-grid");grid.hidden=![...grid.children].some(a=>!a.hidden);grid.closest(".mag-latest").hidden=n>0&&grid.hidden;
  if(write)syncURL();
 }
 categories.forEach(b=>b.addEventListener("click",()=>{category=b.dataset.magCategory;render(true);}));
 input.maxLength=120;input.addEventListener("input",()=>render(true));
 reset.addEventListener("click",()=>{category="all";input.value="";render(true);input.focus();});
 window.addEventListener("popstate",()=>{readURL();render();});
 readURL();render();controls.hidden=false;
})();
