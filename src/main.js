import '@fontsource/cormorant-garamond/cyrillic-600.css';
import '@fontsource/cormorant-garamond/cyrillic-700.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/cormorant-garamond/latin-ext-700.css';
import '@fontsource-variable/manrope';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createPlayhead } from './motion.js';
import { createWorld } from './world.js';
import PATH from './path.json';
import mark from './mark.json';
import { FACTS as F } from './facts.js';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0); // after a slow frame catch up, instead of stretching the opening
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const capture = new URLSearchParams(location.search).has('capture');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- facts into the page ---------- */
const tel = (n) => 'tel:' + n.replace(/\s/g, '');
$('.addr').textContent = (F.city + ', ' + F.address).replace(', пр.', ',\nпр.');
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
const clamp = gsap.utils.clamp(0, 1), lerp = (a, b, k) => a + (b - a) * k;
const state = { at: 0, section: 0, p: [0, 0, 0, 0, 0, 0], mouse: { x: 0, y: 0 }, look: { x: 0, y: 0 }, hour: 8, grow: 1, pour: 0 };
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = 1 - (e.clientY / innerHeight) * 2; });
let drink = 'coffee', lumps = 0, world = null;

/* ---------- order ---------- */
function orderLink() {
  const what = (drink === 'coffee' ? 'кофе' : 'лимонад') + (lumps ? `, сахар: ${lumps}` : '') + ($('#sweet').checked ? ' и десерт' : '');
  $('#order').href = `https://wa.me/${F.whatsapp}?text=` + encodeURIComponent(`Здравствуйте! Хочу заказать: ${what}.`);
}
$$('[data-drink]').forEach((b) => b.addEventListener('click', () => {
  drink = b.dataset.drink; $$('[data-drink]').forEach((o) => o.setAttribute('aria-pressed', o === b)); orderLink(); world?.serve(drink, reduced);
}));
$('#sweet').addEventListener('change', (e) => { orderLink(); if (e.target.checked) world?.sprinkle(); });
$('#sugar').addEventListener('click', () => { lumps = lumps >= 6 ? 0 : lumps + 1; $('#sugar b').textContent = lumps; orderLink(); if (lumps) world?.sugar(); });
orderLink();

/* ---------- the one timeline ---------- */
const HOLD = PATH.hold, FLY = PATH.fly, STEP = HOLD + FLY, total = HOLD * 6 + FLY * 5;
const sections = $$('.s'), scrims = $$('#scrim i');
const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
sections.forEach((el, i) => {
  const at = i * STEP, parts = el.querySelectorAll('.col > *, .foot > *'), side = i === 0 ? 2 : i === 2 ? 1 : 0;
  if (i) tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: .45 }, at - .35).fromTo(parts, { y: 54 }, { y: 0, duration: .7, stagger: .05, ease: 'power3.out' }, at - .35);
  if (i) tl.fromTo(scrims[side], { opacity: 0 }, { opacity: 1, duration: .7, immediateRender: i < 2 }, at - .5);
  const off = i ? at + HOLD - .1 : 1.1; // the dive starts early: the title is in the scene, not on the page
  if (i < 5) tl.to(el, { autoAlpha: 0, duration: .45 }, off).to(parts, { y: -40, duration: .5, stagger: .03, ease: 'power2.in' }, off - .05).to(scrims[side], { opacity: 0, duration: .7 }, off);
});
tl.set({}, {}, total);

/* ---------- a logo-shaped cut, for the opening and for long menu jumps ---------- */
const wipe = $('#wipe'), pen = wipe.getContext('2d'), hop = { v: 0 };
let wiping = false;
function contour(s, dy = 0) { mark.halo.forEach(([x, y], n) => pen[n ? 'lineTo' : 'moveTo'](innerWidth / 2 + x * s, innerHeight / 2 - (y + dy) * s)); }
function drawWipe() {
  const W = innerWidth, H = innerHeight;
  if (!(hop.v > 0 && hop.v < 1)) { if (wiping) pen.clearRect(0, 0, W, H); wiping = false; return; }
  wiping = true; pen.clearRect(0, 0, W, H);
  const cover = hop.v < .5, k = cover ? hop.v * 2 : (hop.v - .5) * 2, s = (6 + Math.pow(k, 2.6) * 2600) * Math.max(W / 1512, H / 945);
  if (cover && k < .004) return;
  pen.fillStyle = '#4a230d'; pen.beginPath(); if (!cover) pen.rect(0, 0, W, H); contour(s, .12); pen.closePath(); pen.fill('evenodd');
}

/* ---------- any window size: the 1512x945 design is scaled, extra room goes around it ---------- */
let zoom = 1;
function layout() {
  zoom = Math.min(innerWidth / 1512, innerHeight / 945);
  const root = document.documentElement.style;
  root.setProperty('--k', zoom); root.setProperty('--vw', innerWidth / zoom + 'px'); root.setProperty('--vh', innerHeight / zoom + 'px');
  wipe.width = innerWidth; wipe.height = innerHeight; wiping = true; world?.resize(zoom);
}

/* ---------- the day runs along the flight: 08:00 above the cup, night at the door ---------- */
const HOURS = [[0, 8], [HOLD, 8.4], [STEP, 9.3], [2 * STEP, 11], [3 * STEP, 14], [3 * STEP + HOLD, 15], [4 * STEP + .1, 16.4], [4 * STEP + HOLD * .85, 22], [5 * STEP, 23], [total, 23.5]];
function hourAt(t) { let i = HOURS.findIndex((h) => h[0] >= t); i = i < 1 ? 1 : i; const [a, b] = [HOURS[i - 1], HOURS[i]]; return lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]))); }

/* ---------- per-frame DOM: write only what changed ---------- */
const notes = $$('.notes li'), navs = $$('nav button'), knob = $('.roast i'), clockEl = $('.clock'), partEl = $('.part');
const seen = new Map(), changed = (key, value) => (seen.get(key) === value ? false : (seen.set(key, value), true));
function update(t) {
  state.at = t; state.section = Math.max(0, Math.min(5, Math.floor((t + FLY / 2) / STEP)));
  for (let i = 0; i < 6; i++) state.p[i] = gsap.utils.clamp(-.5, 1.5, (t - i * STEP) / HOLD);
  state.hour = hourAt(t); state.pour = clamp((t - 3 * STEP + 1.1) / .9);
  if (changed('section', state.section)) navs.forEach((b, i) => (i === state.section ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  const k = clamp((state.p[2] - .12) / .73), note = Math.min(2, Math.floor(k * 3));
  if (changed('note', note)) notes.forEach((li, i) => li.classList.toggle('on', i === note));
  if (changed('knob', Math.round(k * 200))) knob.style.left = k * 100 + '%';
  const h = state.hour, mins = Math.round(h * 12) * 5;
  if (changed('clock', mins)) clockEl.textContent = String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  const part = h < 17 ? 'День. Перерыв на кофе.' : h < 20.5 ? 'Вечер. Зажигаются окна.' : 'Ночь. Ещё по одной до закрытия.';
  if (changed('part', part)) partEl.textContent = part;
}

/* ---------- loading: real progress fills the cup ---------- */
const loader = $('#loader'), STEPS = 7 + 1 + 3; // files, fonts, warm-up
let done = 0;
const onStep = () => { done++; loader?.style.setProperty('--fill', Math.min(1, done / STEPS)); };
history.scrollRestoration = 'manual';
if (!capture) scrollTo(0, 0);

const born = performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
layout();
const fonts = Promise.all(['700 200px "Cormorant Garamond"', '500 17px "Manrope Variable"'].map((f) => document.fonts.load(f, 'CАя'))).then(onStep);
world = await createWorld($('#gl'), import.meta.env.BASE_URL + 'models/', mark, onStep);
await fonts;
layout(); update(0);
await world.warmUp(state);
addEventListener('resize', layout);

/* drag to look around, click to throw beans */
let grab = null, open = capture;
addEventListener('pointerdown', (e) => { if (open && e.button === 0 && !e.target.closest('a,button,label,input')) { grab = { x: e.clientX, y: e.clientY, moved: 0 }; document.documentElement.classList.add('grab'); } });
addEventListener('pointermove', (e) => { if (!grab) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.moved = Math.max(grab.moved, Math.hypot(dx, dy)); if (grab.moved > 5) { grab.lx = gsap.utils.clamp(-.75, .75, -dx / innerWidth * 1.7); grab.ly = gsap.utils.clamp(-.12, .16, dy / innerHeight * .4); } });
const release = (e) => { if (grab && e.type === 'pointerup' && grab.moved <= 5) world.burst(e.clientX, e.clientY, 18); grab = null; document.documentElement.classList.remove('grab'); };
addEventListener('pointerup', release); addEventListener('pointercancel', release);

/* ---------- scroll -> playhead -> flight ---------- */
const VH_PER_UNIT = 60, spacer = $('#spacer'), head = createPlayhead({ omega: 3.6, maxSpeed: 3.2 });
spacer.style.height = total * VH_PER_UNIT + 100 + 'vh';
let target = 0;

/* ---------- loop ---------- */
const meter = new URLSearchParams(location.search).has('fps') ? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fps' })) : null;
let before = 0, spent = [];
function frame(now) {
  requestAnimationFrame(frame);
  // the display's own timestamp: evenly spaced, unlike the moment this code happens to run
  const time = now / 1000, dt = Math.min(.1, Math.max(0, time - before)); before = time;
  const lag = reduced ? 1 : 1 - Math.exp(-dt * 4.5);
  state.mouse.x += (pointer.x - state.mouse.x) * lag; state.mouse.y += (pointer.y - state.mouse.y) * lag;
  state.look.x += ((grab?.lx ?? 0) - state.look.x) * lag; state.look.y += ((grab?.ly ?? 0) - state.look.y) * lag;
  const goal = target * total;
  if (open) world.keepUp(dt * 1000);
  if (reduced) head.jump(goal); else if (!(hop.v > 0 && hop.v < 1)) head.step(goal, dt);
  tl.time(head.x); update(head.x); if (open) drawWipe(); world.render(state, reduced ? 0 : time);
  if (meter) {
    (window.__log ??= []).push([now, head.x]); if (window.__log.length > 3000) window.__log.shift();
    spent.push(dt);
    if (spent.length === 60) { const avg = spent.reduce((a, b) => a + b) / 60, i = world.info();
      meter.textContent = `${Math.round(1 / avg)} fps · worst frame ${Math.round(Math.max(...spent) * 1000)} ms · x${i.ratio.toFixed(2)} · ${i.programs} shaders · ${i.calls} calls · ${Math.round(i.triangles / 1000)}k tri`; spent = []; }
  }
}

/* ---------- the loader's cup becomes the window, and the city rises out of the coffee ---------- */
function reveal() {
  const from = 170 * zoom, shot = { k: 0 };
  const paint = () => {
    const W = innerWidth, H = innerHeight, s = from * Math.pow(2600 * Math.max(W / 1512, H / 945) / from, shot.k);
    pen.clearRect(0, 0, W, H); wiping = true;
    if (shot.k >= 1) return;
    pen.fillStyle = '#07140c'; pen.beginPath(); pen.rect(0, 0, W, H); contour(s); pen.closePath(); pen.fill('evenodd');
  };
  const show = gsap.timeline({ onComplete: () => { loader.remove(); open = true; document.documentElement.classList.remove('loading'); } });
  if (reduced) return show.to(loader, { opacity: 0, duration: .3 });
  state.grow = 0; paint();
  gsap.to(state, { grow: 1, duration: 3.2, delay: .9, ease: 'power1.inOut' });
  show.set(loader, { background: 'none' })
    .to('#loader .word', { opacity: 0, y: 14, duration: .3, ease: 'power2.in' }, 0)
    .to('#loader .cup', { opacity: 0, scale: 1.06, duration: .45, ease: 'power2.inOut' }, .1)
    .to(shot, { k: 1, duration: 1.5, ease: 'power3.inOut', onUpdate: paint }, .25)
    .from('.s1 .sub,.s1 .hint,#chrome', { opacity: 0, duration: .8, stagger: .1 }, 1.3);
}

if (capture) {
  // test / recording hook: nothing moves until the caller asks for a frame
  loader.remove(); document.documentElement.classList.remove('loading');
  document.head.insertAdjacentHTML('beforeend', '<style>*{transition:none!important}</style>');
  window.__seek = (progress, time, opts = {}) => {
    const t = progress * total; tl.time(t); update(t);
    if (opts.mouse) Object.assign(state.mouse, opts.mouse);
    if (opts.look) Object.assign(state.look, opts.look);
    if (opts.grow !== undefined) state.grow = opts.grow;
    if (opts.drink) { $(`[data-drink=${opts.drink}]`).click(); if (opts.done) world.serve(opts.drink, true); }
    if (opts.hour !== undefined) state.hour = opts.hour;
    if (opts.burst) world.burst(...opts.burst);
    if (opts.sugar) world.sugar(); if (opts.sprinkle) world.sprinkle();
    world.render(state, time);
  };
  window.__step = { STEP, HOLD, FLY, total }; window.__world = world;
} else {
  ScrollTrigger.create({ trigger: spacer, start: 'top top', end: 'bottom bottom', onUpdate: (self) => (target = self.progress) });
  await wait(Math.max(0, 1300 - (performance.now() - born))); // let the pour be seen on a fast connection
  requestAnimationFrame((now) => { before = now / 1000; frame(now); reveal(); });
}

$$('[data-go]').forEach((el) => el.addEventListener('click', (e) => {
  e.preventDefault(); const i = +el.dataset.go, at = i ? i * STEP + HOLD * (i === 5 ? .8 : .45) : 0;
  const go = () => scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * at / total, behavior: 'instant' });
  if (reduced || Math.abs(i - state.section) <= 1) return go(); // next door: fly there
  gsap.killTweensOf(hop);
  let landed = false;
  gsap.fromTo(hop, { v: .001 }, { v: 1, duration: 1.5, ease: 'none', onUpdate() { if (!landed && hop.v >= .5) { landed = true; go(); head.jump(at); } } });
}));
document.documentElement.dataset.ready = '1';
