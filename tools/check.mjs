// The built page in a browser: pictures, accessibility, the whole triangle made with the keys alone, and the sound.
//   npm run build && node tools/check.mjs        (needs the preinstalled Playwright)
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)); }
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4319', '--strictPort'], { stdio: 'pipe' });
await new Promise((ok) => server.stdout.on('data', (d) => d.toString().includes('4319') && ok()));
const URL = 'http://localhost:4319/';
mkdirSync('shots', { recursive: true });
mkdirSync('results', { recursive: true });
const problems = [], out = {};
const expect = (ok, what) => { if (!ok) problems.push(what); };
const browser = await chromium.launch();
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function open(width, height, lang) {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  if (lang) await context.addInitScript((l) => localStorage.setItem('lang', l), lang);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`script error: ${e.message}`));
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
      const small = await page.evaluate(() => [...document.querySelectorAll('button, input:not([type=checkbox]), .check')].filter((e) => e.getBoundingClientRect().height < 47.5).map((e) => e.outerHTML.slice(0, 60)));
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
    const ids = await page.locator('#choose option').evaluateAll((o) => o.map((x) => x.value));
    out.diagrams = ids.length;
    for (const id of ids) {
      await page.selectOption('#choose', id);
      await page.locator('#c').screenshot({ path: `shots/diagram-${id}.png` });
    }
    await page.selectOption('#choose', 'circle');
    const before = await page.locator('#list li').count();
    await page.locator('#add').focus(); await page.keyboard.press('Enter');
    expect(await page.locator('#list li').count() === before + 1, 'adding does nothing');
    await page.locator('[data-open="new-1"]').focus(); await page.keyboard.press('Enter');
    await page.locator('[data-remove="new-1"]').focus(); await page.keyboard.press('Enter');
    expect(await page.locator('#list li').count() === before, 'removing does nothing');
    await page.reload();
    expect(await page.locator('#choose').inputValue() === 'circle', 'the sheet is not kept');
    await page.addScriptTag({ content: axe });
    const v = await page.evaluate(async () => (await window.axe.run()).violations.map((x) => `${x.id} ${x.nodes.length} ${x.nodes[0].target}`));
    v.forEach((x) => problems.push(`axe circle: ${x}`));
    await context.close();
  }

  // With the internet gone, after one visit.
  {
    const { context, page } = await open(390, 844, 'hi');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    out.offline = await page.locator('#list li').count() > 0;
    await page.selectOption('#choose', 'eye');
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.locator('#make-stl').click()]);
    out.offline_file = readFileSync(await download.path()).length;
    expect(out.offline && out.offline_file > 1000, 'does not work offline');
    await context.close();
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
