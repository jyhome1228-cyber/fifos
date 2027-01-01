// Enhance only the images in a guide or an open help post. The list stays text-only.
(() => {
  const shots = document.querySelectorAll('.guide-section .play-shot, .reader .play-shot');
  if (!shots.length || !window.HTMLDialogElement?.prototype.showModal) return;

  const viewer = document.createElement('dialog');
  viewer.className = 'shot-viewer';
  viewer.setAttribute('aria-labelledby', 'shot-name');
  viewer.innerHTML = `
    <div class="shot-bar">
      <strong id="shot-name"></strong>
      <button type="button" class="shot-zoom">원본 크기</button>
      <button type="button" class="shot-close" autofocus>닫기</button>
    </div>
    <div class="shot-stage" tabindex="0" role="region" aria-label="게임 화면"><img alt=""></div>`;
  const stage = viewer.querySelector('.shot-stage');
  const photo = stage.querySelector('img');
  const zoom = viewer.querySelector('.shot-zoom');
  const title = viewer.querySelector('#shot-name');
  document.body.append(viewer);

  function setZoom(actual, x = 0.5, y = 0.5) {
    stage.classList.toggle('actual', actual);
    zoom.textContent = actual ? '화면 맞춤' : '원본 크기';
    // Keep the tapped control in view when the original is wider than a phone.
    stage.scrollLeft = photo.clientWidth * x - stage.clientWidth / 2;
    stage.scrollTop = photo.clientHeight * y - stage.clientHeight / 2;
  }
  zoom.addEventListener('click', () => setZoom(!stage.classList.contains('actual')));
  photo.addEventListener('click', event => {
    if (!zoom.hidden) setZoom(!stage.classList.contains('actual'),
      event.offsetX / photo.clientWidth, event.offsetY / photo.clientHeight);
  });
  viewer.querySelector('.shot-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === stage) viewer.close();
  });
  viewer.addEventListener('close', () => {
    document.documentElement.classList.remove('viewing-shot');
    photo.removeAttribute('src');
  });
  function updateFit() {
    zoom.hidden = Number(photo.getAttribute('width')) <= stage.clientWidth && Number(photo.getAttribute('height')) <= stage.clientHeight;
    if (zoom.hidden) setZoom(false);
  }
  window.addEventListener('resize', () => { if (viewer.open) updateFit(); });
  for (const figure of shots) {
    const image = figure.querySelector('img');
    const label = figure.querySelector('.shot-label');
    const name = label.textContent;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'shot-open';
    open.setAttribute('aria-haspopup', 'dialog');
    open.setAttribute('aria-label', name + ' 화면 크게 보기');
    open.textContent = '크게 보기';
    label.after(open);
    open.addEventListener('click', () => {
      title.textContent = name;
      photo.alt = image.alt;
      photo.width = Number(image.getAttribute('width'));
      photo.height = Number(image.getAttribute('height'));
      photo.src = image.currentSrc || image.src;
      document.documentElement.classList.add('viewing-shot');
      viewer.showModal();
      setZoom(false);
      updateFit();
    });
  }
})();
