import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.PORTAL_QA_URL || 'http://127.0.0.1:8765';
const browser = await chromium.launch({ headless:true, executablePath:process.env.CHROMIUM_PATH || undefined });
try {
  for (const width of [320, 390, 1440]) {
    const mobile = width < 760;
    const page = await browser.newPage({ viewport:{width,height:mobile ? 844 : 900}, isMobile:mobile, hasTouch:mobile, reducedMotion:'reduce' });
    const press = el => mobile ? el.tap() : el.click();
    const errors = [], requests = [];
    page.on('pageerror', error => errors.push(error.message));
    const track = req => {
      if (new URL(req.url()).pathname.includes('/guide/images/')) requests.push(req.url());
    };
    const go = async path => {
      assert.ok((await page.goto(base+path)).ok(), path);
      await page.evaluate(() => document.fonts.ready);
    };
    page.on('request', track);
    await go('/support/');
    const posts = await page.locator('.board-list .note').evaluateAll(nodes => nodes.map(node => node.id));
    assert.equal(posts.length, 8);
    assert.deepEqual(requests, [], 'No screenshot requests on the support list');
    page.off('request', track);

    let panned = false;
    for (const path of ['/guide/', ...posts.map(id => '/support/?post='+id)]) {
      await go(path);
      const shots = page.locator('.guide-section .play-shot, .reader .play-shot');
      assert.equal(await shots.count(), path === '/guide/' ? 10 : 1, path);
      for (const [i, shot] of (await shots.all()).entries()) {
        const id = width+' '+path+' #'+i;
        const image = shot.locator('img');
        await image.scrollIntoViewIfNeeded();
        const src = await image.evaluate(async img => {
          await img.decode();
          return img.alt.trim() && img.naturalWidth === Number(img.getAttribute('width')) &&
            img.naturalHeight === Number(img.getAttribute('height')) && img.clientWidth > 0 &&
            Math.abs(img.clientHeight - img.clientWidth * img.naturalHeight / img.naturalWidth) <= 2 && img.currentSrc;
        });
        assert.ok(src, id+' image dimensions, aspect ratio and alt text');
        const open = shot.locator('.shot-open');
        await press(open);
        const viewer = page.locator('.shot-viewer[open]');
        const stage = viewer.locator('.shot-stage');
        const zoom = viewer.locator('.shot-zoom');
        assert.equal(await viewer.locator('#shot-name').textContent(), await shot.locator('.shot-label').textContent(), id);
        assert.equal(await stage.locator('img').evaluate(async img => { await img.decode(); return img.currentSrc; }), src, id);
        assert.ok(await viewer.locator('.shot-bar').evaluate(el => el.scrollWidth <= el.clientWidth+1), id+' viewer controls');
        assert.ok(await stage.evaluate(el => el.scrollWidth <= el.clientWidth+1 && el.scrollHeight <= el.clientHeight+1), id);
        if (await zoom.isVisible()) {
          await press(zoom);
          const moved = await stage.evaluate(el => {
            const img = el.querySelector('img');
            if (img.clientWidth !== img.naturalWidth || img.clientHeight !== img.naturalHeight) return false;
            el.scrollTo(0,0);
            el.scrollBy(80,80);
            return el.scrollLeft > 0 || el.scrollTop > 0;
          });
          assert.ok(moved, id+' original size must allow panning');
          panned = true;
          await press(zoom);
          assert.ok(await stage.evaluate(el => !el.scrollTop && !el.scrollLeft && !el.classList.contains('actual')), id);
        }
        if (i % 2) await page.keyboard.press('Escape');
        else await press(viewer.locator('.shot-close'));
        await page.waitForSelector('html.viewing-shot', {state:'detached'});
        assert.ok(await open.evaluate(button => document.activeElement === button), id+' restore focus');
      }
      const overflow = await page.evaluate(() => [...document.querySelectorAll('html,.play-shot,.play-shot figcaption,.shot-label,.shot-hint')]
        .filter(el => el.scrollWidth > el.clientWidth+1).map(el => el.className || el.tagName));
      assert.deepEqual(overflow, [], path+' '+width);
    }
    if (mobile) assert.ok(panned);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, 'guide and support screenshot loading, fit, zoom, pan and return passed');
  }
} finally { await browser.close(); }
