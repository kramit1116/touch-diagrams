const { chromium } = require('playwright'), fs = require('fs');
(async () => { const b = await chromium.launch(); for (const [w, h] of [[1280, 860], [390, 844]]) { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => console.log(e.message));
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(600);
  for (const k of ['book', 'good']) { await p.click('#' + k); await p.screenshot({ path: `out/${w}-look-${k}.png` }); await p.click('#finger');
    const r = await p.locator('#c').boundingBox(), X = (x) => r.x + x / 150 * r.width, Y = (y) => r.y + y / 108 * r.height;
    await p.mouse.move(X(30), Y(80)); for (let x = 30; x <= 64; x += 1) { await p.mouse.move(X(x), Y(x < 56 ? 81 : 78)); await p.waitForTimeout(8); }
    await p.screenshot({ path: `out/${w}-feel-${k}.png` }); console.log(w, k, await p.textContent('#say'));
    if (w > 1000) fs.writeFileSync(`out/all-${k}.png`, Buffer.from((await p.evaluate(() => all())).split(',')[1], 'base64')); await p.click('#finger'); } }
  await b.close(); })();
