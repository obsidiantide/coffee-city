import '@fontsource/cormorant-garamond/cyrillic-600.css';
import '@fontsource/cormorant-garamond/cyrillic-700.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/cormorant-garamond/latin-ext-700.css';
import '@fontsource-variable/manrope';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createPlayhead, createGates } from './motion.js';
import { createScene } from './scene.js';
import mark from './mark.json';
import { FACTS as F } from './facts.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const capture = new URLSearchParams(location.search).has('capture');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- facts into the page ---------- */
const tel = (n) => 'tel:' + n.replace(/\s/g, '');
$('.addr').textContent = F.city + ', ' + F.address;
$('.phones').innerHTML = `<a href="${tel(F.phone)}">${F.phone}</a><br><a href="${tel(F.phoneAlt)}">${F.phoneAlt}</a>`;
$('.ig').textContent = '@' + F.instagram; $('.ig').href = `https://www.instagram.com/${F.instagram}/`;
$('.rating').textContent = `оценка ${F.rating} из 5`;
$('#call').textContent = F.phone; $('#call').href = tel(F.phone);
$('.wa').href = `https://wa.me/${F.whatsapp}`;
$$('.map').forEach((a) => (a.href = F.maps));
function openState() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baku', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const on = h >= F.open && h < F.close;
  $$('.badge').forEach((b) => { b.classList.toggle('on', on); b.querySelector('b').textContent = on ? 'Сейчас открыто, до 00:00' : 'Сейчас закрыто, с 08:00'; });
}
openState(); setInterval(openState, 60000);

/* ---------- state ---------- */
const state = { section: 0, p: [0, 0, 0, 0, 0, 0], mouse: { x: 0, y: 0 }, spin: 0, fill: 0, drink: 'coffee', sweet: 0, hour: 8, intro: 1, slot: { x: 0, y: 0, w: 1 } };
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = 1 - (e.clientY / innerHeight) * 2; });
let userFill = null, spinVel = 0, lumps = 0, scene = null;

/* ---------- order ---------- */
function orderLink() {
  const what = (state.drink === 'coffee' ? 'кофе' : 'лимонад') + (lumps ? `, сахар: ${lumps}` : '') + ($('#sweet').checked ? ' и десерт' : '');
  $('#order').href = `https://wa.me/${F.whatsapp}?text=` + encodeURIComponent(`Здравствуйте! Хочу заказать: ${what}.`);
}
function choose(drink) {
  state.drink = drink;
  $$('[data-drink]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.drink === drink));
  orderLink();
  userFill = { v: 0 }; gsap.to(userFill, { v: 1, duration: reduced ? 0 : 1.6, ease: 'power1.inOut' });
}
$$('[data-drink]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.drink)));
$('#sweet').addEventListener('change', (e) => { orderLink(); gsap.to(state, { sweet: e.target.checked ? 1 : 0, duration: .7, ease: 'back.out(1.6)' }); });
orderLink();
$('#sugar').addEventListener('click', () => {
  if (!userFill && state.fill < .9) choose(state.drink);
  lumps = lumps >= 6 ? 0 : lumps + 1; $('#sugar b').textContent = lumps; orderLink();
  if (lumps) scene?.sugar();
});
let dragX = null;
$('#drag').addEventListener('pointerdown', (e) => { dragX = e.clientX; e.target.setPointerCapture(e.pointerId); });
$('#drag').addEventListener('pointermove', (e) => { if (dragX === null) return; spinVel = (e.clientX - dragX) * .008; state.spin += spinVel; dragX = e.clientX; });
addEventListener('pointerup', () => (dragX = null));

/* ---------- the one timeline ---------- */
const HOLD = 3, WIPE = 1.3, STEP = HOLD + WIPE;
const trans = Array.from({ length: 5 }, () => ({ v: 0 }));
const holds = Array.from({ length: 6 }, () => ({ v: 0 }));
const sections = $$('.s');
const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
holds.forEach((h, i) => {
  const at = i * STEP, last = i === 5;
  tl.to(h, { v: 1, duration: last ? HOLD : HOLD + WIPE, ease: 'none' }, i === 0 ? 0 : at - WIPE / 2);
  if (i) tl.from(sections[i].querySelectorAll('.col > *'), { y: 46, opacity: 0, duration: .5, stagger: .07, ease: 'power3.out' }, at - .25);
  if (!last) tl.to(trans[i], { v: 1, duration: WIPE }, at + HOLD);
});
tl.from('.plan', { x: 60, opacity: 0, duration: .8, ease: 'power3.out' }, 5 * STEP + .2);

/* ---------- transitions: coffee wave and logo contour ---------- */
const wipe = $('#wipe'), pen = wipe.getContext('2d'), wave = gsap.parseEase('power2.inOut');
const STYLE = [['wave', '#4a230d'], ['mark', '#fbf3d0'], ['wave', '#c7813f'], ['mark', '#0e2417'], ['wave', '#5a2c10']];
const hop = { v: 0 }; // a menu jump: one logo transition straight to the chosen section
let wiping = false;
function drawWipe(time) {
  const hopping = hop.v > 0 && hop.v < 1, i = hopping ? 0 : trans.findIndex((t) => t.v > 0.0005 && t.v < 0.9995);
  const W = innerWidth, H = innerHeight;
  if (i < 0) { if (wiping) pen.clearRect(0, 0, W, H); wiping = false; return; }
  wiping = true; pen.clearRect(0, 0, W, H);
  const v = hopping ? hop.v : trans[i].v, [kind, color] = hopping ? ['mark', '#5a2c10'] : STYLE[i], cover = v < .5, k = cover ? v * 2 : (v - .5) * 2;
  pen.fillStyle = color; pen.beginPath();
  if (kind === 'wave') {
    const y = H + 90 - wave(k) * (H + 180), amp = 26 + 44 * Math.sin(Math.PI * k), base = cover ? H + 200 : -200;
    pen.moveTo(0, base);
    for (let x = 0; x <= W + 24; x += 24) pen.lineTo(x, y + Math.sin(x / 190 + time * 2 + v * 9) * amp + Math.sin(x / 77 - time) * amp * .3);
    pen.lineTo(W, base);
  } else {
    if (cover && k < .004) return;
    const s = (6 + Math.pow(k, 2.6) * 2600) * Math.max(W / 1512, H / 945);
    if (!cover) pen.rect(0, 0, W, H);
    mark.halo.forEach(([x, y], n) => pen[n ? 'lineTo' : 'moveTo'](W / 2 + x * s, H / 2 - (y + .12) * s));
  }
  pen.closePath(); pen.fill('evenodd');
}

/* ---------- any window size: the 1512x945 design is scaled, extra room goes around it ---------- */
let zoom = 1;
function measureSlot() { const r = $('#slot').getBoundingClientRect(); state.slot = { x: r.x + r.width / 2, y: r.y + r.height * .46, w: r.width * .98 }; }
function layout() {
  zoom = Math.min(innerWidth / 1512, innerHeight / 945);
  const root = document.documentElement.style;
  root.setProperty('--k', zoom); root.setProperty('--vw', innerWidth / zoom + 'px'); root.setProperty('--vh', innerHeight / zoom + 'px');
  wipe.width = innerWidth; wipe.height = innerHeight; wiping = true;
  measureSlot(); scene?.resize(zoom);
}

/* ---------- per-frame DOM: write only what changed ---------- */
const SKY = [[8, '#f7b98a', '#fbe3b4'], [11, '#8cc7e6', '#dff0e4'], [16, '#86bfe0', '#f4e9c4'], [19, '#c4613f', '#f0a25c'], [21, '#1b2147', '#5a3a58'], [24, '#070d1c', '#16203a']];
const LIGHT = ['#0e2417', '#f6edc9', '#1d1009', '#f3e7bd', null, '#0e2417'];
const DARK_UI = [false, true, false, true, null, false];
const notes = $$('.notes li'), navs = $$('nav button'), bg = $('#bg'), chrome = $('#chrome'), knob = $('.roast i'), clockEl = $('.clock'), partEl = $('.part');
const seen = new Map();
const changed = (key, value) => (seen.get(key) === value ? false : (seen.set(key, value), true));
function update() {
  state.section = trans.filter((t) => t.v >= .5).length;
  holds.forEach((h, i) => (state.p[i] = h.v));
  if (changed('section', state.section)) {
    sections.forEach((el, i) => (el.style.visibility = i === state.section ? 'visible' : 'hidden'));
    navs.forEach((b, i) => (i === state.section ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  }
  const k = gsap.utils.clamp(0, 1, (state.p[2] - .08) / .8), note = Math.min(2, Math.floor(k * 3));
  if (changed('note', note)) notes.forEach((li, i) => li.classList.toggle('on', i === note));
  if (changed('knob', Math.round(k * 200))) knob.style.left = k * 100 + '%';
  state.fill = userFill ? userFill.v : gsap.utils.clamp(0, 1, (state.p[3] - .12) / .38);
  state.hour = 8 + gsap.utils.clamp(0, 1, (state.p[4] - .12) / .76) * 16;
  const darkUi = state.section === 4 ? state.hour < 19 : DARK_UI[state.section];
  if (changed('ui', darkUi)) chrome.style.setProperty('--ui', darkUi ? '#24130a' : '#fbf3d0');
  const h = state.hour, mins = Math.round(h * 12) * 5;
  if (changed('clock', mins)) clockEl.textContent = String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  const part = h < 11.5 ? 'Утро. Первая чашка.' : h < 17 ? 'День. Перерыв на кофе.' : h < 21 ? 'Вечер. Зажигаются лампы.' : 'Ночь. Ещё по одной до закрытия.';
  if (changed('part', part)) partEl.textContent = part;
  let sky;
  if (state.section === 4) {
    const step = Math.round(h * 50) / 50;
    let i = SKY.findIndex((s) => s[0] >= step); i = Math.max(1, i);
    const [a, b] = [SKY[i - 1], SKY[i]], f = gsap.utils.clamp(0, 1, (step - a[0]) / (b[0] - a[0])), mix = (n) => gsap.utils.interpolate(a[n], b[n], f);
    sky = `linear-gradient(${mix(1)}, ${mix(2)})`;
    if (changed('dusk', step < 19)) {
      sections[4].style.color = step < 19 ? '#24130a' : '#fbf3d0';
      sections[4].querySelector('.kicker').style.color = step < 19 ? '#6a3413' : '#e8a868';
    }
  } else sky = state.section === 0 || state.section === 5 ? 'radial-gradient(120% 90% at 50% 45%, #1c4a2c, #0e2417 60%, #07140c)' : LIGHT[state.section];
  if (changed('sky', sky)) bg.style.background = sky;
}

/* ---------- loading: real progress fills the cup ---------- */
const loader = $('#loader'), STEPS = 5 + 1 + 6; // models, fonts, sections warmed up
let done = 0;
const onStep = () => { done++; loader?.style.setProperty('--fill', Math.min(1, done / STEPS)); };
history.scrollRestoration = 'manual';
if (!capture) scrollTo(0, 0);

const born = performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
layout();
const fonts = Promise.all(['700 200px "Cormorant Garamond"', '500 17px "Manrope Variable"'].map((f) => document.fonts.load(f, 'CАя'))).then(onStep);
scene = await createScene($('#gl'), import.meta.env.BASE_URL + 'models/', mark, onStep);
await fonts;
layout();
await scene.warmUp();
addEventListener('resize', layout);

/* a click on empty space throws beans; a click on the logo also spins it */
addEventListener('pointerdown', (e) => {
  if (!open || e.target.closest('a,button,label,input,#drag')) return;
  const onMark = state.section === 0 && Math.abs(e.clientX - state.slot.x) < state.slot.w / 2 && Math.abs(e.clientY - state.slot.y) < state.slot.w * .36;
  scene.burst(e.clientX, e.clientY, onMark ? 45 : 16);
  if (onMark) scene.spin();
});

/* ---------- scroll -> playhead -> timeline ---------- */
const VH_PER_UNIT = 64, total = tl.duration();
const spacer = $('#spacer');
spacer.style.height = total * VH_PER_UNIT + 100 + 'vh';
const head = createPlayhead();
const gate = createGates(trans.map((_, i) => [i * STEP + HOLD, (i + 1) * STEP]));
let target = 0, open = capture;

/* ---------- loop ---------- */
const meter = new URLSearchParams(location.search).has('fps') ? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fps' })) : null;
let before = 0, spent = [];
function frame(now) {
  requestAnimationFrame(frame);
  // the display's own timestamp: evenly spaced, unlike the moment this code happens to run
  const time = now / 1000, dt = Math.min(.1, Math.max(0, time - before)); before = time;
  const lag = reduced ? 1 : 1 - Math.pow(.93, dt * 60);
  state.mouse.x += (pointer.x - state.mouse.x) * lag; state.mouse.y += (pointer.y - state.mouse.y) * lag;
  if (dragX === null) { state.spin += spinVel * dt * 60; spinVel *= Math.pow(.9, dt * 60); }
  const goal = gate(target * total);
  if (reduced) head.jump(goal); else if (!(hop.v > 0 && hop.v < 1)) head.step(goal, dt);
  tl.time(head.x);
  update(); if (open) drawWipe(time); scene.render(state, reduced ? 0 : time);
  if (meter) {
    (window.__log ??= []).push([now, head.x]); if (window.__log.length > 3000) window.__log.shift();
    spent.push(dt);
    if (spent.length === 60) { const avg = spent.reduce((a, b) => a + b) / 60, i = scene.info();
      meter.textContent = `${Math.round(1 / avg)} fps · worst frame ${Math.round(Math.max(...spent) * 1000)} ms · x${i.ratio.toFixed(2)} · ${i.programs} shaders · ${i.calls} calls · ${Math.round(i.triangles / 1000)}k tri`; spent = []; }
  }
}

/* ---------- the loader's cup becomes the window into the page ---------- */
function reveal() {
  const from = 170 * zoom, shot = { k: 0 }, ink = '#07140c';
  const paint = () => {
    const W = innerWidth, H = innerHeight, s = from * Math.pow(2600 * Math.max(W / 1512, H / 945) / from, shot.k);
    pen.clearRect(0, 0, W, H); wiping = true;
    if (shot.k >= 1) return;
    pen.fillStyle = ink; pen.beginPath(); pen.rect(0, 0, W, H);
    mark.halo.forEach(([x, y], n) => pen[n ? 'lineTo' : 'moveTo'](W / 2 + x * s, H / 2 - y * s));
    pen.closePath(); pen.fill('evenodd');
  };
  const show = gsap.timeline({ onComplete: () => { loader.remove(); open = true; document.documentElement.classList.remove('loading'); } });
  if (reduced) { state.intro = 1; return show.to(loader, { opacity: 0, duration: .3 }); }
  state.intro = 0; paint();
  show.set(loader, { background: 'none' })
    .to('#loader .word', { opacity: 0, y: 14, duration: .3, ease: 'power2.in' }, 0)
    .to('#loader .cup', { opacity: 0, scale: 1.06, duration: .45, ease: 'power2.inOut' }, .1)
    .to(shot, { k: 1, duration: 1.5, ease: 'power3.inOut', onUpdate: paint }, .25)
    .to(state, { intro: 1, duration: 1.7, ease: 'power3.out' }, .75)
    .from('h1 .l1,h1 .l2', { yPercent: 28, opacity: 0, duration: 1.1, stagger: .12, ease: 'power3.out' }, .8)
    .from('.s1 .kicker,.s1 .sub,.s1 .hint,#chrome', { opacity: 0, duration: .8, stagger: .08 }, 1.3);
}

if (capture) {
  // test / recording hook: nothing moves until the caller asks for a frame
  loader.remove(); document.documentElement.classList.remove('loading');
  document.head.insertAdjacentHTML('beforeend', '<style>*{transition:none!important}</style>');
  window.__seek = (progress, time, opts = {}) => {
    tl.progress(progress);
    if (opts.mouse) Object.assign(pointer, opts.mouse), Object.assign(state.mouse, opts.mouse);
    if (opts.drink) { state.drink = opts.drink; userFill = { v: opts.fill ?? 1 }; $$('[data-drink]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.drink === opts.drink)); }
    if (opts.spin !== undefined) state.spin = opts.spin;
    if (opts.sweet !== undefined) { state.sweet = opts.sweet; $('#sweet').checked = opts.sweet > 0; }
    update();
    if (opts.burst) scene.burst(...opts.burst), opts.burst[2] > 30 && scene.spin();
    if (opts.sugar) scene.sugar(), ($('#sugar b').textContent = opts.sugar);
    drawWipe(time); scene.render(state, time);
  };
  window.__step = { STEP, HOLD, WIPE, total };
} else {
  ScrollTrigger.create({ trigger: spacer, start: 'top top', end: 'bottom bottom', onUpdate: (self) => (target = self.progress) });
  await wait(Math.max(0, 1300 - (performance.now() - born))); // let the pour be seen on a fast connection
  requestAnimationFrame((now) => { before = now / 1000; frame(now); reveal(); });
}

const HOLD_AT = [0, 2.6, 1.4, 2.2, 1.5, 3.1];
$$('[data-go]').forEach((el) => el.addEventListener('click', (e) => {
  e.preventDefault(); const i = +el.dataset.go, at = Math.min(total, i ? i * STEP + HOLD_AT[i] : 0);
  const go = () => scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * at / total, behavior: 'instant' });
  if (reduced || Math.abs(i - state.section) <= 1) return go(); // next door: just play through
  gsap.killTweensOf(hop);
  let landed = false;
  gsap.fromTo(hop, { v: .001 }, { v: 1, duration: 1.5, ease: 'none', onUpdate() { if (!landed && hop.v >= .5) { landed = true; go(); head.jump(at); } } });
}));
document.documentElement.dataset.ready = '1';
