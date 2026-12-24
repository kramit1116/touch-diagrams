import '@fontsource/anek-devanagari/400.css';
import '@fontsource/anek-devanagari/600.css';
import './style.css';
import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { asUnicode, toBraille } from '../core/braille';
import { brf, threemf } from '../core/files';
import { felt, heights, type Field } from '../core/heights';
import { conePaper, swellPaper } from '../core/paper';
import { pdf } from '../core/pdf';
import { layout, type LaidOut } from '../core/layout';
import { RULES, type Point, type Sheet } from '../core/sheet';
import { solid, stl } from '../core/solid';
import { asPrinted, triangle } from '../core/templates';
import { describe, messages, things, under, type Lang } from '../core/words';
import { printed as print } from './print';
import { noiseVoice } from './sound';
import { say, type Key } from './strings';

const RES = 0.25;
let lang: Lang = (localStorage.getItem('lang') as Lang) === 'en' ? 'en' : 'hi';
const t = (k: Key) => say(lang, k);

// What the teacher has said. Everything else follows from it.
const corners: Point[] = [[22, 82], [132, 82], [58, 20]];
const typed: Record<string, string | undefined> = {};
let touch = false, printed = false, sounds = false;

const sheetNow = (): Sheet => triangle({ A: corners[0], B: corners[1], C: corners[2], lang, top: typed.top, base: typed.base, height: typed.height });

interface View { sheet: LaidOut; feel: Float32Array; look: HTMLCanvasElement; dark: HTMLCanvasElement; f: Field }

function paint(f: Field, colour: (i: number) => [number, number, number]) {
  const img = new ImageData(f.W, f.H);
  for (let i = 0; i < f.z.length; i++) { const [r, g, b] = colour(i); img.data.set([r, g, b, 255], i * 4); }
  const c = document.createElement('canvas');
  c.width = f.W; c.height = f.H;
  c.getContext('2d')!.putImageData(img, 0, 0);
  return c;
}

function prepare(sheet: LaidOut): View {
  const f = heights(sheet, RES), soft = felt(f);
  const feel = Float32Array.from(soft.z, (v) => Math.min(1, Math.pow(v / 0.6, 0.7)));
  const high = matchMedia('(prefers-contrast: more)').matches;
  // One lamp from the upper left: what is raised is known by its shadow, and is a little darker on top.
  const look = paint(f, (i) => {
    if (high) return f.z[i] > 0.1 ? [0, 0, 0] : [255, 255, 255];
    const dx = (f.z[i + 1] || 0) - (f.z[i - 1] || 0), dy = (f.z[i + f.W] || 0) - (f.z[i - f.W] || 0);
    const s = Math.max(-1, Math.min(1, (dx + dy) * 1.1)), k = 1 - 0.3 * Math.min(1, f.z[i] * 2);
    return s > 0 ? [(244 + 11 * s) * k, (245 + 10 * s) * k, (238 + 17 * s) * k] : [(244 + 150 * s) * k, (245 + 140 * s) * k, (238 + 150 * s) * k];
  });
  const dark = paint(f, (i) => [23 + 219 * feel[i], 28 + 170 * feel[i], 19 + 130 * feel[i]]);
  return { sheet, feel, look, dark, f };
}

let ours: View, book: View;
const view = () => (printed ? book : ours);

const app = document.querySelector('#app')!;
let canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D;
const trail = document.createElement('canvas');
const tc = trail.getContext('2d')!;
let finger: Point = [20, 95], speed = 0, last = 0, keyboard = false;
let voice: ReturnType<typeof noiseVoice> | null = null;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function tip(c: CanvasRenderingContext2D) {
  const x = finger[0] / RES, y = finger[1] / RES, r = 6.5 / RES;
  const q = c.createRadialGradient(x, y, r * 0.35, x, y, r);
  q.addColorStop(0, '#000f'); q.addColorStop(1, '#0000');
  c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

function draw() {
  const v = view();
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!touch) { ctx.drawImage(v.look, 0, 0); return; }
  // Only what is under the finger, and a trail that fades.
  ctx.drawImage(trail, 0, 0);
  tip(ctx);
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(v.dark, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#171c13';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (keyboard) { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#f2c695'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(finger[0] / RES, finger[1] / RES, 6.5 / RES, 0, 7); ctx.stroke(); }
}

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

function announce(text: string) {
  const el = $('#under');
  if (el.textContent !== text) el.textContent = text;
}

function move(x: number, y: number, byKey = false) {
  const s = view().sheet;
  x = Math.max(0, Math.min(s.w - 0.5, x)); y = Math.max(0, Math.min(s.h - 0.5, y));
  speed = Math.min(1, speed + (byKey ? 0.7 : Math.hypot(x - finger[0], y - finger[1]) / 12));
  if (calm.matches) tc.clearRect(0, 0, trail.width, trail.height);
  else { tc.globalAlpha = 0.5; tip(tc); }
  finger = [x, y];
  keyboard = byKey;
  // With the eye closed to the page, what is under the finger is not given away.
  if (byKey || !touch) announce(under(s, finger, lang) || t('nothing'));
}

function frame(now: number) {
  if (touch) {
    if (!calm.matches) {
      tc.globalCompositeOperation = 'destination-out'; tc.globalAlpha = 1;
      tc.fillStyle = `rgba(0,0,0,${Math.min(0.2, (now - last) / 700)})`;
      tc.fillRect(0, 0, trail.width, trail.height);
      tc.globalCompositeOperation = 'source-over';
    }
    draw();
  }
  if (voice) {
    const v = view(), i = Math.floor(finger[1] / RES) * v.f.W + Math.floor(finger[0] / RES);
    voice.set({ speed: sounds ? speed : 0, height: v.feel[i] || 0 });
  }
  speed *= 0.85;
  last = now;
  requestAnimationFrame(frame);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The parts that change with every letter typed; the fields themselves are left alone. */
function update() {
  ours = prepare(layout(sheetNow()));
  const s = ours.sheet;
  if (canvas.width !== ours.f.W || canvas.height !== ours.f.H) { canvas.width = trail.width = ours.f.W; canvas.height = trail.height = ours.f.H; }
  for (const label of sheetNow().labels) {
    const placed = s.placed.find((p) => p.id === label.id), key = s.key.find((k) => k.id === label.id);
    const cells = toBraille(label.text.trim()).cells;
    $(`#dots-${label.id}`).textContent = asUnicode(cells);
    $(`#where-${label.id}`).textContent = !cells.length ? '' : `${cells.length} ${t('cells')} · ${key ? (key.onSheet ? `${t('inKey')} “${placed?.sign}”` : t('noRoom')) : t('onSheet')}`;
  }
  $('#list').innerHTML = describe(s, lang).map((d) => `<li>${esc(d.text)}</li>`).join('');
  $('#messages').innerHTML = messages(s, lang).map((m, i) => `<li class="${m.decide ? 'decide' : ''}"><span id="m${i}">${esc(m.text)}</span>${m.about ? ` <button type="button" data-about="${m.about}" aria-describedby="m${i}">${t('go')}</button>` : ''}</li>`).join('');
  draw();
}

function goTo(about: string) {
  const [kind, id] = about.split(':');
  if (kind === 'label') { $(`#label-${id}`).focus(); return; }
  const line = view().sheet.lines.find((l) => l.id === id);
  if (!line) return;
  canvas.focus();
  move(...line.pts[Math.floor((line.pts.length - 1) / 2)], true);
  draw();
}

function startSound() {
  if (voice) return;
  const audio = new AudioContext();
  voice = noiseVoice(audio);
}

function save(name: string, type: string, data: Uint8Array | string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

async function make(what: string) {
  const status = $(`#status-${what}`);
  status.textContent = t('making');
  try {
    const sheet = ours.sheet;
    if (what === 'cone' || what === 'swell') {
      await document.fonts.load('20px "Anek Devanagari"', 'क a');
      save(`triangle-${what}.pdf`, 'application/pdf', await pdf((what === 'cone' ? conePaper : swellPaper)(sheet, lang, print)));
    } else if (what === 'brf') save('triangle.brf', 'text/plain', brf(sheet, lang));
    else {
      const wasm = await Module({ locateFile: () => wasmUrl });
      wasm.setup();
      if (what === 'stl') save('triangle.stl', 'model/stl', stl(solid(wasm, sheet)));
      else if (what === '3mf') save('triangle.3mf', 'model/3mf', threemf(solid(wasm, sheet)));
      else save('triangle-on-paper.stl', 'model/stl', stl(solid(wasm, sheet, false)));
    }
    status.textContent = t('made');
  } catch (e) {
    console.warn(e);
    status.textContent = t('failed');
  }
}

function render() {
  document.documentElement.lang = lang;
  const names = sheetNow().labels;
  app.innerHTML = `
<header><div class="row" style="justify-content:space-between;align-items:flex-start;margin:0"><h1>${t('title')}</h1><button type="button" id="lang" lang="${lang === 'hi' ? 'en' : 'hi'}">${t('other')}</button></div><p>${t('lead')}</p></header>
<div class="stage">
  <canvas id="c" tabindex="0" role="application" aria-label="${t('canvas')}"></canvas>
  <p id="under" class="say" aria-live="polite"></p>
  <div class="row"><button type="button" id="eye">${t('eye')}</button><button type="button" id="finger">${t('finger')}</button><label class="check"><input type="checkbox" id="sound"> ${t('sound')}</label></div>
  <div class="row"><button type="button" id="ours">${t('ours')}</button><button type="button" id="book">${t('book')}</button></div>
  <p id="try" style="margin-top:10px">${t('tryIt')}</p>
</div>
<div>
  <section aria-labelledby="h-names"><h2 id="h-names">${t('names')}</h2>${names.map((l) => `<div class="field"><label for="label-${l.id}">${esc(l.name[lang])}</label><input id="label-${l.id}" data-label="${l.id}" value="${esc(l.text)}" maxlength="40" autocomplete="off"><p class="dots" id="dots-${l.id}" aria-hidden="true"></p><p class="where" id="where-${l.id}"></p></div>`).join('')}</section>
  <section aria-labelledby="h-changed"><h2 id="h-changed">${t('changed')}</h2><ul id="messages"></ul></section>
  <section aria-labelledby="h-list"><h2 id="h-list">${t('list')}</h2><ol id="list"></ol>
    <fieldset><legend>${t('corners')}</legend><div class="corners">${corners.map((p, i) => [0, 1].map((k) => `${k === 0 ? `<span>${t('corner')} ${i + 1}</span>` : ''}<input type="number" inputmode="numeric" min="8" max="${k ? RULES.sheet.h - 8 : RULES.sheet.w - 8}" value="${p[k]}" data-corner="${i}" data-axis="${k}" aria-label="${t('corner')} ${i + 1}, ${t(k ? 'down' : 'across')}">`).join('')).join('')}</div></fieldset></section>
  <section aria-labelledby="h-make"><h2 id="h-make">${t('make')}</h2>${([['cone', 'coneName', 'coneHelp', ['cone']], ['swell', 'swellName', 'swellHelp', ['swell']], ['stl', 'printerName', 'stlHelp', ['stl', '3mf', 'paper']]] as const).map(([id, name, help, buttons]) => `<h3>${t(name)}</h3><p>${t(help)}</p><div class="row">${buttons.map((b) => `<button type="button" data-make="${b}">${t(b)}</button>`).join('')}</div>${buttons.map((b) => `<p id="status-${b}" class="say" role="status" data-for="${id}"></p>`).join('')}`).join('')}<h3>${t('brfName')}</h3><p>${t('brfHelp')}</p><button type="button" data-make="brf">${t('brf')}</button><p id="status-brf" class="say" role="status"></p></section>
</div>`;
  canvas = $<HTMLCanvasElement>('#c');
  ctx = canvas.getContext('2d')!;
  canvas.width = canvas.height = 0;

  const pressed = () => {
    for (const [id, on] of [['eye', !touch], ['finger', touch], ['ours', !printed], ['book', printed]] as const) $(`#${id}`).setAttribute('aria-pressed', String(on));
    canvas.classList.toggle('finger', touch);
    $('#try').hidden = !touch;
    tc.clearRect(0, 0, trail.width, trail.height);
    draw();
  };
  $('#lang').onclick = () => { lang = lang === 'hi' ? 'en' : 'hi'; localStorage.setItem('lang', lang); render(); $('#lang').focus(); };
  $('#eye').onclick = () => { touch = false; pressed(); };
  $('#finger').onclick = () => { touch = true; announce(''); pressed(); };
  $('#ours').onclick = () => { printed = false; pressed(); };
  $('#book').onclick = () => { printed = true; touch = true; pressed(); };
  $<HTMLInputElement>('#sound').checked = sounds;
  $<HTMLInputElement>('#sound').onchange = (e) => { sounds = (e.target as HTMLInputElement).checked; if (sounds) startSound(); };
  app.querySelectorAll<HTMLButtonElement>('[data-make]').forEach((b) => { b.id = `make-${b.dataset.make}`; b.onclick = () => void make(b.dataset.make!); });
  app.querySelectorAll<HTMLInputElement>('[data-label]').forEach((input) => { input.oninput = () => { typed[input.dataset.label!] = input.value; update(); }; });
  app.querySelectorAll<HTMLInputElement>('[data-corner]').forEach((input) => {
    input.onchange = () => {
      const i = Number(input.dataset.corner), k = Number(input.dataset.axis), max = Number(input.max);
      const v = Math.max(8, Math.min(max, Math.round(Number(input.value) || 0)));
      corners[i][k] = v;
      // The base stays level.
      if (k === 1 && i < 2) corners[1 - i][1] = v;
      app.querySelectorAll<HTMLInputElement>('[data-corner]').forEach((other) => { other.value = String(corners[Number(other.dataset.corner)][Number(other.dataset.axis)]); });
      update();
    };
  });
  $('#messages').onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-about]'); if (b) goTo(b.dataset.about!); };

  canvas.onpointermove = canvas.onpointerdown = (e) => {
    const r = canvas.getBoundingClientRect(), s = view().sheet;
    move(((e.clientX - r.left) / r.width) * s.w, ((e.clientY - r.top) / r.height) * s.h);
  };
  let next = -1;
  canvas.onkeydown = (e) => {
    const step = e.shiftKey ? 1 : 4;
    const by: Record<string, Point> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (by[e.key]) { e.preventDefault(); move(finger[0] + by[e.key][0], finger[1] + by[e.key][1], true); }
    else if (e.key === 'h' || e.key === 'H') { const s = view().sheet; $('#under').textContent = `${under(s, finger, lang) || t('nothing')}: ${Math.round(finger[0])}, ${Math.round(finger[1])}`; }
    else if (e.key === 'n' || e.key === 'N') { const list = things(view().sheet, lang); next = (next + 1) % list.length; move(...list[next].at, true); $('#under').textContent = list[next].text; }
    else if (e.key === 'Escape') { $('#eye').focus(); }
    else return;
    draw();
  };

  update();
  pressed();
}

book = prepare(asPrinted());
render();
requestAnimationFrame(frame);
