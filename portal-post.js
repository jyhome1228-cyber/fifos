// The list, reader, home feed and old bookmark URLs use the same static posts.
(() => {
  const notes = [...document.querySelectorAll('.board-list .note')];
  if (!notes.length) return;
  const board = notes[0].closest('.updates-board,.info-container');
  const params = new URLSearchParams(location.search);
  const isSupport = notes.some(note => note.id === 'faq-1');
  const isQuestion = note => note.id.startsWith('faq-');
  function legacyLink() {
    const id = location.hash.slice(1);
    if (id === 'faq' && isSupport) location.replace('?group=faq');
    else if (notes.some(note => note.id === id)) location.replace('?post=' + id);
  }
  legacyLink();
  window.addEventListener('hashchange', legacyLink);

  const filters = [...board.querySelectorAll('[data-filter]')];
  const search = board.querySelector('.note-search input');
  const pageSize = 10;
  const faq = isSupport && params.get('group') === 'faq';
  const current = notes.find(note => note.id === params.get('post'));
  let category = filters.find(b => b.dataset.filter === params.get('category'))?.dataset.filter || '전체';
  let page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  search.value = params.get('q') || '';
  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const index = new Map(notes.map(note => [note, normalize(note.textContent)]));
  const title = note => note.querySelector('.entry strong').textContent.trim();
  function matches() {
    const terms = search.value.trim().split(/\s+/).map(normalize);
    return notes.filter(note => (!faq || isQuestion(note)) &&
      (category === '전체' || category === note.dataset.category) &&
      terms.every(term => index.get(note).includes(term)));
  }
  function href(number, post) {
    const query = new URLSearchParams();
    if (post) query.set('post', post.id);
    if (faq) query.set('group', 'faq');
    if (category !== '전체') query.set('category', category);
    if (search.value.trim()) query.set('q', search.value.trim());
    if (number > 1) query.set('page', number);
    return query.size ? '?' + query : './';
  }
  function element(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text) item.textContent = text;
    return item;
  }
  function link(url, text) {
    const anchor = element('a', '', text);
    anchor.href = url;
    return anchor;
  }
  if (isSupport) {
    const active = current ? (isQuestion(current) ? '?group=faq' : '?post=' + current.id) : faq ? '?group=faq' : './';
    for (const tab of document.querySelectorAll('.portal-subtabs a')) {
      if (tab.getAttribute('href') === active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
  }

  function copyControl(url) {
    const wrap = element('div', 'post-share');
    const button = element('button', 'note-link', '링크 복사');
    const status = element('span', 'sr-only');
    status.setAttribute('role', 'status');
    button.type = 'button';
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(url);
        button.textContent = '복사 완료';
        status.textContent = '글 주소를 복사했습니다.';
      } catch {
        const field = element('input');
        field.readOnly = true;
        field.value = url;
        field.setAttribute('aria-label', '직접 복사할 글 주소');
        wrap.replaceChildren(element('span', '', '주소를 선택해 복사하세요.'), field);
        field.select();
      }
    });
    wrap.append(button, status);
    return wrap;
  }

  function showPost(note) {
    const label = title(note);
    const intro = note.querySelector('.note-title > span')?.textContent.trim();
    const canonical = new URL('?post=' + note.id, location.href).href;
    document.title = label + ' | ' + document.title;
    document.querySelector('link[rel=canonical]').href = canonical;
    for (const meta of document.querySelectorAll('meta[name],meta[property]')) {
      const key = meta.getAttribute('property') || meta.name;
      if (intro && ['description','og:description','twitter:description'].includes(key)) meta.content = intro;
      if (['og:title','twitter:title'].includes(key)) meta.content = document.title;
      if (key === 'og:url') meta.content = canonical;
    }
    const article = element('article', 'reader');
    article.setAttribute('aria-labelledby', 'post-title');
    const head = element('header');
    const heading = element('h2', '', label);
    heading.id = 'post-title';
    const date = note.querySelector('time');
    head.append(note.querySelector('.note-category'));
    if (date) head.append(date);
    head.append(heading);
    if (intro) head.append(element('p', 'post-intro', intro));

    const results = matches();
    const at = results.indexOf(note);
    const listPage = i => Math.floor(i / pageSize) + 1;
    const back = link(href(at >= 0 ? listPage(at) : page), faq ? '질문 목록으로' : '목록으로');
    article.append(head, note.querySelector('.note-body'), back, copyControl(canonical));
    const adjacent = element('nav', 'post-neighbors');
    adjacent.setAttribute('aria-label', '같은 목록의 다른 글');
    if (at >= 0) {
      for (const i of [at - 1, at + 1]) {
        if (!results[i]) continue;
        const neighbor = link(href(listPage(i), results[i]));
        neighbor.append(element('span', '', i < at ? '윗글' : '아랫글'), element('strong', '', title(results[i])));
        adjacent.append(neighbor);
      }
    }
    board.replaceChildren(article);
    if (adjacent.childElementCount) board.append(adjacent);
  }
  if (current) {
    showPost(current);
    return;
  }

  const count = board.querySelector('#note-count');
  const empty = board.querySelector('#empty-notes');
  const pages = element('nav', 'board-pages');
  pages.setAttribute('aria-label', '게시판 페이지');
  board.append(pages);
  if (params.has('post')) {
    const missing = element('p', 'post-missing', '해당 글을 찾을 수 없습니다. 목록에서 다른 글을 선택해 주세요.');
    missing.setAttribute('role', 'status');
    board.prepend(missing);
  }
  function render(change) {
    const results = matches();
    const total = Math.ceil(results.length / pageSize);
    page = Math.min(page, total || 1);
    const start = (page - 1) * pageSize;
    const visible = new Set(results.slice(start, start + pageSize));
    for (const note of notes) {
      note.hidden = !visible.has(note);
      if (!note.hidden) note.querySelector('.entry').href = href(page, note);
    }
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === category));
    const group = faq ? '자주 묻는 질문' : category;
    count.textContent = (search.value.trim() ? '검색 결과' : group) + ' ' + results.length + '건';
    empty.hidden = !!results.length;
    pages.replaceChildren();
    pages.hidden = total < 2;
    if (total > 1) {
      const first = Math.max(1, Math.min(page - 1, total - 2));
      if (page > 1) pages.append(link(href(page - 1), '이전'));
      for (let i = first; i <= Math.min(first + 2, total); i++) {
        const a = link(href(i), String(i));
        a.setAttribute('aria-label', i + '페이지');
        if (page === i) a.setAttribute('aria-current', 'page');
        pages.append(a);
      }
      if (page < total) pages.append(link(href(page + 1), '다음'));
    }
    if (change) history.replaceState(null, '', href(page));
  }
  for (const button of filters) button.addEventListener('click', () => {
    category = button.dataset.filter;
    page = 1;
    render(true);
  });
  search.addEventListener('input', () => {
    page = 1;
    render(true);
  });
  render(false);
})();
