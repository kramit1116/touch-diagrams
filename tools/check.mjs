// The built page in a browser: pictures, accessibility, the whole triangle made with the keys alone, and the sound.
//   npm run build && node tools/check.mjs        (needs the preinstalled Playwright)
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)); }
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4319', '--strictPort'], { stdio: 'pipe' });
let complaint = '';
server.stderr.on('data', (d) => (complaint += d));
await new Promise((ok, no) => {
  server.stdout.on('data', (d) => d.toString().includes('4319') && ok());
  // Another preview on the port, or no build: say which.
  server.on('exit', (code) => no(new Error(`the preview server ended (${code}): ${complaint.trim()}`)));
});
const URL = 'http://localhost:4319/';
mkdirSync('shots', { recursive: true });
mkdirSync('results', { recursive: true });
const problems = [], out = {};
const expect = (ok, what) => { if (!ok) problems.push(what); };
const browser = await chromium.launch();
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

/** Choose a diagram by its little drawing, and see the change open (for what lies under it). */
const choose = (page, id) => page.click(`#choose label:has(input[value="${id}"])`);
const unfold = (page) => page.evaluate(() => { const d = document.querySelector('#changing'); d.open = true; });

/** `first` is a first visit; otherwise the right angle has been found before. */
async function open(width, height, lang, first = false, more = {}) {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, ...more });
  if (!first) await context.addInitScript(() => localStorage.setItem('tried', '1'));
  if (lang) await context.addInitScript((l) => localStorage.setItem('lang', l), lang);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`script error: ${e.message} ${(e.stack ?? '').split('\n').slice(0, 4).join(' | ')}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('request', (r) => expect(r.url().startsWith(URL) || /^(blob|data):/.test(r.url()), `went elsewhere: ${r.url()}`));
  await page.goto(URL);
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}

try {
  for (const [name, w, h] of [['phone', 390, 844], ['tablet', 820, 1180], ['desk', 1440, 900]]) {
    for (const lang of ['hi', 'en']) {
      const { context, page } = await open(w, h, lang);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(wide <= w, `${name} ${lang} scrolls sideways: ${wide}`);
      await page.screenshot({ path: `shots/${name}-${lang}.png`, fullPage: true });
      await page.addScriptTag({ content: axe });
      const v = await page.evaluate(async () => (await window.axe.run()).violations.map((x) => `${x.id} ${x.nodes.length} ${x.nodes[0].target}`));
      out[`axe_${name}_${lang}`] = v.length;
      v.forEach((x) => problems.push(`axe ${name} ${lang}: ${x}`));
      const small = await page.evaluate(() => [...document.querySelectorAll('button, input:not([type=checkbox]), .check')].filter((e) => (e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 47.5)).map((e) => e.outerHTML.slice(0, 60)));
      expect(small.length === 0, `small targets: ${small}`);
      // Under one finger, after a short wander.
      await page.click('#finger');
      const box = await page.locator('#c').boundingBox();
      for (let i = 0; i <= 30; i++) await page.mouse.move(box.x + box.width * (0.2 + 0.2 * (i / 30)), box.y + box.height * 0.76);
      await page.locator('.stage').screenshot({ path: `shots/${name}-${lang}-finger.png` });
      await page.click('#eye');
      await page.click('#book');
      await page.click('#eye');
      await page.locator('.stage').screenshot({ path: `shots/${name}-${lang}-book.png` });
      await context.close();
    }
  }

  // With the keys alone, reading what a screen reader is given.
  {
    const { context, page } = await open(1280, 900, 'hi');
    const focused = () => page.evaluate(() => { const e = document.activeElement; return { id: e.id, label: e.getAttribute('aria-label') ?? e.labels?.[0]?.textContent ?? e.textContent }; });
    const tabTo = async (id) => { for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); if ((await focused()).id === id) return true; } return false; };
    for (const [id, word] of [['label-top', 'क'], ['label-base', 'भुजा'], ['label-height', 'लंब']]) {
      expect(await tabTo(id), `cannot reach ${id}`);
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText(word);
    }
    await page.waitForTimeout(700);
    const said = await page.locator('#status-line').textContent();
    out.said_after_typing = said;
    expect(said.includes('लंब') || said.includes('ऊँचाई'), `nothing said after typing: ${said}`);
    await unfold(page);
    const list = await page.locator('#list li').allTextContents();
    out.description = list;
    expect(list.length === 4 && list[0].includes('आधार') && list[0].includes('11 सेमी'), `the list: ${list}`);
    expect((await page.locator('#where-base').textContent()).includes('पन्ने पर'), 'does not say where the word went');
    mkdirSync('out', { recursive: true });
    out.files = {};
    for (const what of ['cone', 'swell', 'stl', '3mf', 'paper', 'brf']) {
      expect(await tabTo(`make-${what}`), `cannot reach ${what}`);
      const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.keyboard.press('Enter')]);
      const file = `out/${download.suggestedFilename()}`;
      await download.saveAs(file);
      const bytes = readFileSync(file);
      out.files[download.suggestedFilename()] = bytes.length;
      if (what === 'stl') { const n = bytes.readUInt32LE(80); out.stl_triangles = n; expect(bytes.length === 84 + n * 50 && n > 1000, 'the STL is not whole'); }
    }
    // The paper pages as pixels: ten to the millimetre, so that lengths can be read off.
    try {
      for (const [file, name] of [['out/triangle-cone.pdf', 'cone'], ['out/triangle-swell.pdf', 'swell']]) execSync(`pdftoppm -r 254 -png ${file} shots/pdf-${name}`);
      out.ruler_mm = JSON.parse(execSync('python3 tools/ruler.py shots/pdf-swell-1.png').toString());
      expect(Math.abs(out.ruler_mm - 100) < 1, `the ruler is ${out.ruler_mm} mm`);
    } catch (e) { problems.push(`pdf: ${e.message}`); }
    // Walking the sheet.
    await page.focus('#c');
    await page.keyboard.press('n');
    const first = await page.locator('#under').textContent();
    expect(first.length > 2, 'N says nothing');
    const heard = new Set();
    for (let i = 0; i < 40; i++) { await page.keyboard.press(i < 20 ? 'ArrowDown' : 'ArrowRight'); heard.add(await page.locator('#under').textContent()); }
    out.walking_heard = [...heard];
    expect(heard.size >= 2, 'walking says nothing new');
    await page.keyboard.press('Escape');
    expect((await focused()).id === 'eye', 'Esc does not leave the sheet');
    // A narrow corner is asked about, in words, with a way there.
    await unfold(page);
    const third = page.locator('[data-corner="2"]');
    await third.nth(0).fill('128'); await third.nth(0).press('Tab');
    await third.nth(1).fill('66'); await third.nth(1).press('Tab');
    const asked = await page.locator('#messages li.decide').first().textContent();
    out.narrow_message = asked;
    expect(asked.includes('°'), 'no question about the narrow angle');
    await page.locator('#messages li.decide button').first().click();
    expect((await focused()).id === 'c', '"go to it" does not go');
    await context.close();
  }

  // Every diagram, to be looked at, and editing one by keys.
  {
    const { context, page } = await open(1100, 800, 'hi');
    const ids = await page.locator('#choose input').evaluateAll((o) => o.map((x) => x.value));
    out.diagrams = ids.length;
    for (const id of ids) {
      await choose(page, id);
      await page.locator('#c').screenshot({ path: `shots/diagram-${id}.png` });
    }
    await choose(page, 'circle');
    await unfold(page);
    const before = await page.locator('#list li').count();
    await page.locator('#add').focus(); await page.keyboard.press('Enter');
    expect(await page.locator('#list li').count() === before + 1, 'adding does nothing');
    await page.locator('[data-open="new-1"]').focus(); await page.keyboard.press('Enter');
    await page.locator('[data-remove="new-1"]').focus(); await page.keyboard.press('Enter');
    expect(await page.locator('#list li').count() === before, 'removing does nothing');
    await page.reload();
    expect(await page.locator('#choose input:checked').inputValue() === 'circle', 'the sheet is not kept');
    await page.addScriptTag({ content: axe });
    const v = await page.evaluate(async () => (await window.axe.run()).violations.map((x) => `${x.id} ${x.nodes.length} ${x.nodes[0].target}`));
    v.forEach((x) => problems.push(`axe circle: ${x}`));
    await context.close();
  }

  // A browser that refuses all storage: the page draws, takes a name, changes a diagram and makes a file.
  {
    const context = await browser.newContext({ viewport: { width: 1100, height: 800 }, acceptDownloads: true });
    await context.addInitScript(() => {
      const blocked = () => { throw new DOMException('blocked', 'SecurityError'); };
      Object.defineProperty(window, 'localStorage', { configurable: true, get: blocked });
      Object.defineProperty(window, 'indexedDB', { configurable: true, get: blocked });
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`storage blocked: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && problems.push(`storage blocked, console: ${m.text()}`));
    await page.goto(URL);
    await page.waitForSelector('#label-base', { timeout: 5000 }).catch(() => problems.push('storage blocked: nothing is drawn'));
    if (await page.locator('#label-base').count()) {
      await page.fill('#label-base', 'भुजा');
      await page.locator('#label-base').press('Tab');
      await choose(page, 'circle');
      await unfold(page);
      const before = await page.locator('#list li').count();
      await page.locator('#add').click();
      expect(await page.locator('#list li').count() === before + 1, 'storage blocked: the diagram cannot be changed');
      await page.click('#lang');
      const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.click('#make-stl')]);
      out.blocked_storage_file = readFileSync(await download.path()).length;
      expect(out.blocked_storage_file > 1000, 'storage blocked: no file');
    }
    await context.close();
  }

  // With the internet gone, after one visit.
  {
    const { context, page } = await open(390, 844, 'hi');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    out.offline = await page.locator('#list li').count() > 0;
    await choose(page, 'eye');
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.locator('#make-stl').click()]);
    out.offline_file = readFileSync(await download.path()).length;
    expect(out.offline && out.offline_file > 1000, 'does not work offline');
    await context.close();
  }

  // What was changed is still there after looking elsewhere, can be undone, and is said.
  {
    const { context, page } = await open(1100, 800, 'hi');
    await page.fill('#label-base', 'भुजा');
    await choose(page, 'circle');
    await choose(page, 'triangle');
    expect(await page.inputValue('#label-base') === 'भुजा', 'the name was lost by looking at another diagram');
    await page.click('#undo-all');
    expect(await page.inputValue('#label-base') === 'आधार', 'start again does not');
    await page.click('#undo');
    expect(await page.inputValue('#label-base') === 'भुजा', 'undo does not bring it back');
    // Undo gives back what was there, however the hand went on afterwards, and says so only when it did.
    await page.locator('[data-remove="label:height"]').click();
    await page.click('#undo');
    expect(await page.locator('#label-height').count() === 1, 'undo does not bring a removed name back');
    await page.fill('#label-top', 'apex');
    await page.locator('#label-top').press('Tab');
    await page.locator('#label-base').focus();
    await page.click('#undo');
    expect(await page.inputValue('#label-top') === 'शीर्ष', 'tabbing on through the names loses the step back');
    expect(await page.isDisabled('#undo'), 'undo is offered when there is nothing to undo');
    // A corner typed and not left does not travel into the next diagram.
    await unfold(page);
    await page.locator('[data-corner="2"]').first().fill('100');
    const thrown = [];
    page.on('pageerror', (e) => thrown.push(e.message));
    await page.evaluate(() => { const c = document.querySelector('#choose input[value="circle"]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(100);
    await choose(page, 'triangle');
    expect(thrown.length === 0, `a field being replaced still acted: ${thrown.join('; ')}`);
    await unfold(page);
    await page.locator('#add').click();
    await page.waitForTimeout(100);
    out.said_after_adding = await page.locator('#status-line').textContent();
    expect(out.said_after_adding.length > 5, 'nothing said after adding');
    // A sign on the sheet brings a second plate with its word.
    await choose(page, 'cell');
    const files = [];
    page.on('download', (d) => files.push(d.suggestedFilename()));
    await page.click('#make-stl');
    await page.waitForFunction(() => /दो फ़ाइलें/.test(document.querySelector('#status-stl').textContent), null, { timeout: 60_000 });
    await page.waitForTimeout(500);
    expect(files.includes('cell.stl') && files.includes('cell-key.stl'), `files: ${files}`);
    for (const what of ['cone', 'swell']) {
      const [d] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.click(`#make-${what}`)]);
      await d.saveAs(`out/${d.suggestedFilename()}`);
    }
    await context.close();
  }

  // A letter typed and deleted again does not use up the step back.
  {
    const { context, page } = await open(1100, 800, 'hi');
    await page.locator('[data-remove="label:height"]').click();
    await page.locator('#label-top').focus();
    await page.keyboard.press('End');
    await page.keyboard.type('x');
    await page.keyboard.press('Backspace');
    await page.click('#undo');
    expect(await page.locator('#label-height').count() === 1, 'a letter typed and deleted loses the step back');
    await page.click('#undo-all');
    expect(!(await page.locator('#status-line').textContent()).includes('पास में'), 'undo is promised when there is none');
    // A field and its braille light up together.
    await page.locator('#label-base').focus();
    expect(await page.locator('.field.lit label').getAttribute('for') === 'label-base', 'the field is not lit');
    await page.locator('.stage').screenshot({ path: 'shots/lit.png' });
    await context.close();
  }

  // The first visit: the book's drawing in the dark, then ours, and the right angle is said when the finger rests on it.
  for (const lang of ['hi', 'en']) {
    const { context, page } = await open(390, 844, lang, true);
    const pressed = (id) => page.locator(`#${id}`).getAttribute('aria-pressed');
    expect(await pressed('finger') === 'true' && await pressed('book') === 'true', 'the first visit does not begin with the book in the dark');
    await page.screenshot({ path: `shots/first-${lang}.png` });
    let box = await page.locator('#c').boundingBox();
    const at = (x, y) => [box.x + (x / 150) * box.width, box.y + (y / 108) * box.height];
    for (let i = 0; i <= 20; i++) await page.mouse.move(...at(30 + 2 * i, 60 + i));
    await page.screenshot({ path: `shots/first-${lang}-book.png` });
    await page.click('#q-ours');
    box = await page.locator('#c').boundingBox();
    expect(await pressed('ours') === 'true', '"now ours" does not show ours');
    // The mark stands at the foot of the height: (58, 82), 9 mm to the right and up.
    await page.mouse.move(...at(40, 82));
    await page.mouse.move(...at(62.5, 77.5));
    await page.waitForFunction(() => document.querySelector('#quest').classList.contains('found'), null, { timeout: 5000 }).catch(() => problems.push('the right angle is never said'));
    out[`found_${lang}`] = await page.locator('#quest-say').textContent();
    expect(await page.locator('#pair').isVisible(), 'the two are not shown side by side');
    await page.screenshot({ path: `shots/first-${lang}-found.png` });
    await page.locator('#pair').screenshot({ path: `shots/first-${lang}-pair.png` });
    await page.addScriptTag({ content: axe });
    const v = await page.evaluate(async () => (await window.axe.run()).violations.map((x) => `${x.id} ${x.nodes.length} ${x.nodes[0].target}`));
    v.forEach((x) => problems.push(`axe found ${lang}: ${x}`));
    await page.reload();
    expect(await pressed('eye') === 'true' && await page.locator('#quest').isHidden(), 'the search is asked for again');
    await context.close();
  }

  // Under a real fingertip the spot of light is above the finger, not beneath it.
  {
    const { context, page } = await open(390, 844, 'hi', false, { hasTouch: true, isMobile: true });
    await page.click('#finger');
    await page.locator('#c').scrollIntoViewIfNeeded();
    const box = await page.locator('#c').boundingBox();
    const cdp = await context.newCDPSession(page);
    const x = box.x + box.width * 0.4;
    const touchAt = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y: box.y + box.height * y }] });
    // Is the sheet lit at this height in the column under the finger? Only raised things show in the light.
    const litAt = (y) => page.evaluate((at) => {
      const c = document.querySelector('#c'), d = c.getContext('2d').getImageData(Math.round(c.width * 0.4) - 1, Math.round(c.height * at) - 6, 1, 12).data;
      return Array.from({ length: 12 }, (_, i) => d[i * 4] + d[i * 4 + 1]).some((v) => v > 150);
    }, y);
    // The base of the triangle lies 82 mm down a sheet of 102: the finger goes a thumb's width below it.
    const base = 82 / 108;
    await touchAt('touchStart', 0.7);
    await touchAt('touchMove', base + 70 / box.height);
    await page.waitForTimeout(700);
    out.touch_spot_on_base = await litAt(base);
    expect(out.touch_spot_on_base, 'the base is not lit above the finger');
    // Sliding on below the sheet still moves the spot, so the bottom edge can be reached.
    await touchAt('touchMove', 0.9);
    await touchAt('touchMove', 1.25);
    await page.waitForTimeout(100);
    await page.locator('.stage').screenshot({ path: 'shots/touch-lifted.png' });
    // The rim of the spot, one finger-radius above its middle.
    expect(await litAt(1.25 - 70 / box.height - 6.5 / 108), 'the bottom edge cannot be reached');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await context.close();
  }

  // Each letter typed on a slow phone, the processor slowed six times.
  {
    const { context, page } = await open(390, 844, 'hi');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    const times = await page.evaluate(async () => {
      const input = document.querySelector('#label-base'), letters = [], sheets = [];
      for (let i = 0; i < 5; i++) {
        let t = performance.now();
        input.value += 'क';
        input.dispatchEvent(new Event('input'));
        document.body.offsetHeight;
        letters.push(performance.now() - t);
        t = performance.now();
        input.dispatchEvent(new Event('change'));
        sheets.push(performance.now() - t);
      }
      const mid = (v) => Math.round([...v].sort((a, b) => a - b)[2]);
      return { msPerLetter: mid(letters), msForTheSheetAfterAPause: mid(sheets) };
    });
    out.slow_phone = times;
    writeFileSync('results/speed.json', `${JSON.stringify({ what: 'node tools/check.mjs: a 390 px page, processor slowed 6 times, median of 5', ...times }, null, 1)}\n`);
    expect(times.msPerLetter < 100, `a letter takes ${times.msPerLetter} ms`);
    await context.close();
  }

  // Hindi's upper and lower signs are whole on paper: no ink in the outermost rows or columns of any piece of print.
  {
    const { createServer } = await import('vite');
    const dev = await createServer({ server: { port: 0, hmr: false }, logLevel: 'silent' });
    await dev.listen();
    const context = await browser.newContext(), page = await context.newPage();
    await page.goto(dev.resolvedUrls.local[0]);
    out.print_cut = await page.evaluate(async () => {
      await document.fonts.load('20px "Anek Devanagari"', 'क a');
      const { printed } = await import('/src/ui/print.ts');
      const cut = [];
      for (const word of ['पट्टियाँ', 'र्ष', 'कुंजी', 'ऊँ', 'कोन और गोंद से', 'पहले रेखा नापिए: ठीक 10 सेमी', 'ऑक्सीजन कृषि', 'आधारसेशीर्षतककीलंबवतऊँचाईकीरेखाकानामजोबहुतलंबाहै']) {
        for (const size of [3.6, 6.4, 7]) {
          const p = printed(word, size, 40), at = (x, y) => p.ink[y * p.width + x];
          let edge = 0;
          for (let x = 0; x < p.width; x++) edge += at(x, 0) + at(x, p.height - 1);
          for (let y = 0; y < p.height; y++) edge += at(0, y) + at(p.width - 1, y);
          if (edge || !p.ink.some(Boolean)) cut.push(`${word} ${size}`);
          if (p.mm.w > 41) cut.push(`too wide: ${word} ${size} ${p.mm.w}`);
        }
      }
      return cut;
    });
    expect(out.print_cut.length === 0, `print cut: ${out.print_cut}`);
    await context.close();
    await dev.close();
  }

  // Twice the size of letters on a narrow phone.
  {
    const { context, page } = await open(390, 844, 'hi');
    await page.addStyleTag({ content: 'html{font-size:200%}' });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(wide <= 390, `200% text scrolls sideways: ${wide}`);
    await page.screenshot({ path: 'shots/large.png', fullPage: true });
    await context.close();
  }

  // The sound: rendered offline with the same voice the page uses, and measured.
  {
    const { context, page } = await open(800, 600, 'hi');
    const src = readFileSync('src/ui/sound.ts', 'utf8');
    const js = require('typescript').transpileModule(src, { compilerOptions: { target: 9, module: 99 } }).outputText;
    out.sound = await page.evaluate(async (code) => {
      const m = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      const rate = 44100, ctx = new OfflineAudioContext(1, rate * 3, rate), voice = m.noiseVoice(ctx);
      voice.set({ speed: 0.6, height: 0 }, 0); voice.set({ speed: 0.6, height: 1 }, 1); voice.set({ speed: 0, height: 1 }, 2);
      const d = (await ctx.startRendering()).getChannelData(0);
      const part = (a, b) => { let s = 0, peak = 0, jump = 0, cross = 0; for (let i = a * rate; i < b * rate; i++) { s += d[i] * d[i]; peak = Math.max(peak, Math.abs(d[i])); jump = Math.max(jump, Math.abs(d[i] - d[i - 1] || 0)); if ((d[i] >= 0) !== (d[i - 1] >= 0)) cross++; } return { rms: Math.sqrt(s / ((b - a) * rate)), peak, jump, crossings: Math.round(cross / (b - a) / 2) }; };
      return { bare: part(0.2, 1), ridge: part(1.2, 2), still: part(2.4, 3), loudest: part(0, 3).peak };
    }, js);
    const s = out.sound;
    expect(s.ridge.rms > s.bare.rms * 3, 'ridge and bare sheet sound alike');
    expect(s.ridge.crossings > s.bare.crossings * 1.5, 'the ridge is not brighter');
    expect(s.still.rms < 0.001, 'a still finger is heard');
    expect(s.loudest < 0.3, 'too loud');
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}
out.problems = problems;
writeFileSync('results/page.json', JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out, null, 1));
process.exit(problems.length ? 1 : 0);
