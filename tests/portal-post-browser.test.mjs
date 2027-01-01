import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const origin = process.env.PORTAL_QA_URL || 'http://127.0.0.1:8765';
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || undefined});
const errors = [];
try {
  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage({ viewport:{width,height:900}, isMobile:width<760, hasTouch:width<760 });
    page.on('pageerror', error => errors.push(error.message));
    const go = async path => {
      const response = await page.goto(origin + path, {waitUntil:'domcontentloaded'});
      assert.ok(response.ok(), path);
    };
    const fits = async () => {
      const bad = await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.querySelectorAll('html,.portal-subtabs,.board-tools,.entry,.note-title,.note-body,.reader,.reader header,.post-neighbors a,.board-pages,.post-share,.reward-grid>div,.mag-practice')]
          .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
          .map(el => [el.tagName,el.className,el.clientWidth,el.scrollWidth]);
      });
      assert.deepEqual(bad, [], width+' '+page.url()+' '+JSON.stringify(bad));
    };
    for (const dir of ['updates','notices','support']) {
      const path = '/' + dir + '/';
      await go(path);
      await fits();
      const notes = await page.locator('.board-list .note').evaluateAll(rows => rows.map(row => ({
        id:row.id, title:row.querySelector('.entry strong').textContent.trim(),
        intro:row.querySelector('.note-title>span').textContent.trim(),
        category:row.dataset.category, body:row.querySelector('.note-body').innerText
      })));
      assert.equal(new Set(notes.map(n => n.id)).size, notes.length);
      assert.equal(new Set(notes.map(n => n.title)).size, notes.length);
      assert.ok(notes.every(n => n.intro && n.body.length > 100));
      assert.equal(await page.locator('#note-count').textContent(), '전체 '+notes.length+'건');
      for (const button of await page.locator('[data-filter]').all()) {
        const category = await button.getAttribute('data-filter');
        await button.click();
        const expected = notes.filter(n => category === '전체' || category === n.category);
        assert.ok(expected.length);
        assert.equal(await page.locator('#note-count').textContent(), category+' '+expected.length+'건');
        assert.equal(await page.locator('.note:visible').count(), Math.min(expected.length,10));
      }
      // Each deep link must resolve its own copy even when another story has a similar title.
      for (const note of notes) {
        await go(path + '?post=' + note.id);
        const article = await page.locator('.reader').evaluate(el => ({
          title:el.querySelector('h2').textContent, intro:el.querySelector('.post-intro').textContent,
          body:!!el.querySelector('.note-body h3'), canonical:document.querySelector('link[rel="canonical"]').href,
          self:!!el.querySelector('.note-body a[href^="#"]')
        }));
        assert.deepEqual(article, {title:note.title,intro:note.intro,body:true,canonical:page.url(),self:false});
        await fits();
      }
      console.log(width,dir,notes.length,'distinct articles');
    }
    await go('/updates/?post=manager-prizes');
    const history = page.locator('details.post-archive');
    assert.ok(!(await history.locator('ul').isVisible()));
    await history.locator('summary').click();
    assert.ok(await history.locator('ul').isVisible());
    await fits();
    await go('/updates/?page=2');
    const entry = page.locator('.entry:visible').first();
    const next = await entry.locator('strong').innerText();
    await entry.click();
    await page.locator('.post-neighbors a').first().click();
    await page.locator('.post-neighbors a').last().click();
    assert.equal(await page.locator('.reader h2').innerText(),next);
    await page.locator('.reader>a').click();
    assert.equal(new URL(page.url()).searchParams.get('page'),'2');
    assert.equal(await entry.locator('strong').innerText(),next);
    await page.locator('[data-filter="구단"]').click();
    const search = page.locator('.note-search input');
    await search.fill('재계약 협상');
    await page.locator('#contract-negotiations a.entry').click();
    assert.match(await page.locator('.reader h2').innerText(), /영입 협상/);
    await page.locator('.post-share button').click();
    await page.waitForFunction(() => document.querySelector('.post-share input') || document.querySelector('.post-share button')?.textContent === '복사 완료');
    const field = page.locator('.post-share input');
    if (await field.count()) assert.equal(await field.inputValue(), origin+'/updates/?post=contract-negotiations');
    else assert.equal(await page.locator('.post-share button').innerText(),'복사 완료');
    await fits();
    await page.locator('.reader>a').click();
    assert.equal(await search.inputValue(),'재계약 협상');
    assert.equal(await page.locator('[aria-pressed=true][data-filter]').innerText(),'구단');
    await search.fill('no-result-zzzz');
    assert.ok(await page.locator('#empty-notes').isVisible());
    await go('/support/?group=faq');
    assert.equal(await page.locator('.note:visible').count(),5);
    await search.fill('퀵매치');
    await page.locator('#faq-2 .entry').click();
    await page.locator('.reader>a').click();
    assert.equal(await search.inputValue(),'퀵매치');
    assert.equal(new URL(page.url()).searchParams.get('group'),'faq');
    await go('/updates/?post=unknown-post');
    assert.ok(await page.locator('.post-missing').isVisible());
    await go('/events/'); await fits();
    await go('/magazine/leicester-2016/'); await fits();
    await page.close();
    console.log(width,'pagination, search, return, copy, empty and recovery states passed');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
