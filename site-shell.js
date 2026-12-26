(()=>{const header=document.querySelector('.fe-site-header'),nav=header?.querySelector('.fe-site-nav'),toggle=header?.querySelector('.fe-site-menu');if(!header||!nav||!toggle)return;const desktop=matchMedia('(min-width:911px)');let pinned=false,leaveTimer;
function setOpen(open){nav.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'전체 메뉴 닫기':'전체 메뉴 열기')}
function close(){clearTimeout(leaveTimer);pinned=false;setOpen(false)}
toggle.addEventListener('click',()=>{if(pinned||(!desktop.matches&&nav.classList.contains('is-open')))close();else{pinned=true;setOpen(true)}});
nav.addEventListener('pointerenter',e=>{clearTimeout(leaveTimer);if(desktop.matches&&e.pointerType==='mouse')setOpen(true)});
nav.addEventListener('pointerleave',()=>{if(desktop.matches&&!pinned)leaveTimer=setTimeout(close,160)});
header.addEventListener('focusout',e=>{if(!header.contains(e.relatedTarget)&&!pinned)close()});
nav.addEventListener('focusin',e=>{if(desktop.matches&&e.target.matches('.fe-nav-top a'))setOpen(true)});
nav.addEventListener('click',e=>{if(e.target.closest('a'))close()});
document.addEventListener('click',e=>{if(!header.contains(e.target))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('is-open')){toggle.focus();close()}});
desktop.addEventListener?.('change',close);
const skip=document.querySelector('.portal-skip');skip?.addEventListener('click',e=>{const target=document.getElementById(skip.hash.slice(1));if(!target)return;e.preventDefault();target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});});
const topLink=document.querySelector('.fe-top-link');topLink?.addEventListener('click',e=>{e.preventDefault();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})});
// Use a visible text alternative for broken crests and stable layout for media failures.
function recover(img){if(img.dataset.feFallback)return;img.dataset.feFallback='1';const src=img.getAttribute('src')||'';if(src.includes('/crests/')||img.classList.contains('database-crest')){const span=document.createElement('span');span.className='fe-crest-fallback '+[...img.classList].filter(c=>c!=='database-crest').join(' ');span.style.width=(img.width||42)+'px';span.style.height=(img.height||42)+'px';span.textContent='FC';span.setAttribute('role','img');span.setAttribute('aria-label',img.alt||'구단 엠블럼 이미지 없음');img.replaceWith(span)}else{img.classList.add('fe-image-failed');if(img.classList.contains('forza-stadium-photo'))img.alt='경기장 이미지를 불러오지 못했습니다.'}}
document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement)recover(e.target)},true);document.querySelectorAll('img').forEach(img=>{if(img.complete&&img.currentSrc&&!img.naturalWidth)recover(img)});
})();
