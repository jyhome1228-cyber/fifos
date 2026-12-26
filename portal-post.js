(()=>{
 const notes=[...document.querySelectorAll('.board-list .note')];
 if(!notes.length)return;
 const params=new URLSearchParams(location.search);
 function legacy(){
  const id=location.hash.slice(1);
  if(id==='faq'&&document.getElementById('faq-1')) location.replace('?group=faq');
  else if(notes.some(n=>n.id===id)) location.replace('?post='+id);
 }
 legacy();
 window.addEventListener('hashchange',legacy);
 const current=notes.find(n=>n.id===params.get('post'));
 const faq=params.get('group')==='faq'&&document.getElementById('faq-1');
 const tab=current?.id.startsWith('faq-')||faq?'?group=faq':location.search;
 document.querySelectorAll('.portal-subtabs a').forEach(a=>{
  if(a.getAttribute('href')===tab)a.setAttribute('aria-current','page');
 });
 if(current){
  const title=current.querySelector('strong').textContent;
  document.title=title+' | FORZA ELEVEN';
  const article=document.createElement('article');
  article.className='reader';
  const head=document.createElement('header');
  const h=document.createElement('h2');
  h.textContent=title;
  head.append(current.querySelector('.note-category'),current.querySelector('time')||'',h);
  const back=document.createElement('a');
  back.href='./';back.textContent='목록으로';
  article.append(head,current.querySelector('.note-body'),back);
  current.closest('.updates-board,.info-container').replaceChildren(article);
  return;
 }
 if(faq){
  notes.forEach(n=>n.hidden=!n.id.startsWith('faq-'));
  const all=document.createElement('a');all.href='./';all.textContent='전체 이용 안내';
  document.querySelector('.info-container').append(all);
 }
 if(!document.querySelector('.note-search input'))return;
 (() => {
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

 render();
 })();
})();