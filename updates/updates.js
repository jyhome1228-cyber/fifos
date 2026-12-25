(() => {
 const nav=document.getElementById('nav'),menu=document.querySelector('.menu');
 const toggleMenu=open=>{nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));menu.textContent=open?'×':'☰'};
 menu.addEventListener('click',()=>toggleMenu(!nav.classList.contains('open')));
 document.addEventListener('click',e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))toggleMenu(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){toggleMenu(false);menu.focus()}});
 const notes=[...document.querySelectorAll('.board-list .note')],filters=[...document.querySelectorAll('[data-filter]')],search=document.querySelector('.note-search input');
 let category='전체';
 const normalize=value=>value.normalize('NFKC').toLocaleLowerCase('ko-KR').trim();
 const render=()=>{
  const query=normalize(search.value);let count=0;
  for(const note of notes){
   const match=(category==='전체'||category===note.dataset.category)&&(!query||normalize(note.textContent).includes(query));
   note.hidden=!match;if(match)count++;
  }
  filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===category)));
  document.getElementById('note-count').textContent=(category==='전체'?'전체':category)+' '+count+'건';
  document.getElementById('empty-notes').hidden=count>0;
 };
 filters.forEach(button=>button.addEventListener('click',()=>{category=button.dataset.filter;render()}));
 search.addEventListener('input',render);
 const openHash=()=>{
  let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{return}
  const note=notes.find(item=>item.id===id);if(!note)return;
  category='전체';search.value='';render();note.open=true;
  requestAnimationFrame(()=>note.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'auto'}));
 };
 window.addEventListener('hashchange',openHash);render();openHash();
})();