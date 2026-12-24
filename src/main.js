import '@fontsource/cormorant-garamond/cyrillic-600.css';
import '@fontsource/cormorant-garamond/cyrillic-700.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/cormorant-garamond/latin-ext-700.css';
import '@fontsource-variable/manrope';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
const state = { section: 0, p: [0, 0, 0, 0, 0, 0], mouse: { x: 0, y: 0 }, spin: 0, fill: 0, drink: 'coffee', sweet: 0, hour: 8, slot: { x: 0, y: 0, w: 1 } };
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = 1 - (e.clientY / innerHeight) * 2; });
let userFill = null, spinVel = 0;

/* ---------- order ---------- */
function orderLink() {
  const what = (state.drink === 'coffee' ? 'кофе' : 'лимонад') + ($('#sweet').checked ? ' и десерт' : '');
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
const startOf = (i) => (i === 0 ? 0 : i * STEP + 1.2) / tl.duration();

/* ---------- transitions: coffee wave and logo contour ---------- */
const wipe = $('#wipe path');
const STYLE = [['wave', '#4a230d'], ['mark', '#fbf3d0'], ['wave', '#c7813f'], ['mark', '#0e2417'], ['wave', '#5a2c10']];
function drawWipe(time) {
  const i = trans.findIndex((t) => t.v > 0.0005 && t.v < 0.9995);
  if (i < 0) return wipe.setAttribute('d', '');
  const v = trans[i].v, [kind, color] = STYLE[i], W = innerWidth, H = innerHeight;
  const cover = v < .5, k = cover ? v * 2 : (v - .5) * 2;
  wipe.setAttribute('fill', color);
  if (kind === 'wave') {
    const e = gsap.parseEase('power2.inOut')(k), y = H + 90 - e * (H + 180), amp = 26 + 44 * Math.sin(Math.PI * k);
    let edge = '';
    for (let x = 0; x <= W + 24; x += 24) edge += `L${x} ${(y + Math.sin(x / 190 + time * 2 + v * 9) * amp + Math.sin(x / 77 - time) * amp * .3).toFixed(1)}`;
    wipe.setAttribute('d', cover ? `M0 ${H + 200}${edge}L${W} ${H + 200}Z` : `M0 -200${edge}L${W} -200Z`);
  } else {
    const s = 6 + Math.pow(k, 2.6) * 2600, shape = 'M' + mark.halo.map(([x, y]) => `${(W / 2 + x * s).toFixed(1)} ${(H / 2 - (y + .12) * s).toFixed(1)}`).join('L') + 'Z';
    wipe.setAttribute('d', cover ? (k < .004 ? '' : shape) : `M0 0H${W}V${H}H0Z${shape}`);
  }
}

/* ---------- per-frame DOM ---------- */
const SKY = [[8, '#f7b98a', '#fbe3b4'], [11, '#8cc7e6', '#dff0e4'], [16, '#86bfe0', '#f4e9c4'], [19, '#c4613f', '#f0a25c'], [21, '#1b2147', '#5a3a58'], [24, '#070d1c', '#16203a']];
const LIGHT = ['#0e2417', '#f6edc9', '#1d1009', '#f3e7bd', null, '#0e2417'];
const DARK_UI = [false, true, false, true, null, false];
const notes = $$('.notes li'), navs = $$('nav button'), slot = $('#slot'), bg = $('#bg');
function update() {
  state.section = trans.filter((t) => t.v >= .5).length;
  holds.forEach((h, i) => (state.p[i] = h.v));
  sections.forEach((el, i) => (el.style.visibility = i === state.section ? 'visible' : 'hidden'));
  navs.forEach((b, i) => (i === state.section ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  const darkUi = state.section === 4 ? state.hour < 19 : DARK_UI[state.section];
  document.body.style.setProperty('--ui', darkUi ? '#24130a' : '#fbf3d0');
  const r = slot.getBoundingClientRect(); state.slot = { x: r.x + r.width / 2, y: r.y + r.height * .46, w: r.width * .98 };
  const k = gsap.utils.clamp(0, 1, (state.p[2] - .08) / .8);
  notes.forEach((li, i) => li.classList.toggle('on', i === Math.min(2, Math.floor(k * 3))));
  $('.roast i').style.left = k * 100 + '%';
  state.fill = userFill ? userFill.v : gsap.utils.clamp(0, 1, (state.p[3] - .12) / .38);
  state.hour = 8 + gsap.utils.clamp(0, 1, (state.p[4] - .12) / .76) * 16;
  const h = state.hour, mins = Math.round(h * 60 / 15) * 15;
  $('.clock').textContent = String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  $('.part').textContent = h < 11.5 ? 'Утро. Первая чашка.' : h < 17 ? 'День. Перерыв на кофе.' : h < 21 ? 'Вечер. Зажигаются лампы.' : 'Ночь. Ещё по одной до закрытия.';
  if (state.section === 4) {
    let i = SKY.findIndex((s) => s[0] >= h); i = Math.max(1, i);
    const [a, b] = [SKY[i - 1], SKY[i]], f = gsap.utils.clamp(0, 1, (h - a[0]) / (b[0] - a[0])), mix = (n) => gsap.utils.interpolate(a[n], b[n], f);
    bg.style.background = `linear-gradient(${mix(1)}, ${mix(2)})`;
    sections[4].style.color = h < 19 ? '#24130a' : '#fbf3d0';
    sections[4].querySelector('.kicker').style.color = h < 19 ? '#6a3413' : '#e8a868';
  } else bg.style.background = state.section === 0 || state.section === 5
    ? 'radial-gradient(120% 90% at 50% 45%, #1c4a2c, #0e2417 60%, #07140c)' : LIGHT[state.section];
}

const scene = await createScene($('#gl'), import.meta.env.BASE_URL + 'models/', mark);
await document.fonts.ready;
let clock = 0;
function frame(time) {
  clock = time;
  const lag = reduced ? 1 : .07;
  state.mouse.x += (pointer.x - state.mouse.x) * lag; state.mouse.y += (pointer.y - state.mouse.y) * lag;
  if (dragX === null) { state.spin += spinVel; spinVel *= .9; }
  update(); drawWipe(time); scene.render(state, reduced ? 0 : time);
}

const spacer = $('#spacer');
spacer.style.height = tl.duration() * 46 + 100 + 'vh';
if (capture) {
  // test / recording hook: nothing moves until the caller asks for a frame
  document.head.insertAdjacentHTML('beforeend', '<style>*{transition:none!important}</style>');
  window.__seek = (progress, time, opts = {}) => {
    tl.progress(progress);
    if (opts.mouse) Object.assign(pointer, opts.mouse), Object.assign(state.mouse, opts.mouse);
    if (opts.drink) { state.drink = opts.drink; userFill = { v: opts.fill ?? 1 }; $$('[data-drink]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.drink === opts.drink)); }
    if (opts.spin !== undefined) state.spin = opts.spin;
    if (opts.sweet !== undefined) { state.sweet = opts.sweet; $('#sweet').checked = opts.sweet > 0; }
    update(); drawWipe(time); scene.render(state, time);
  };
  window.__starts = [0, 1, 2, 3, 4, 5].map(startOf); window.__step = { STEP, HOLD, WIPE, total: tl.duration() };
} else {
  ScrollTrigger.create({ trigger: spacer, start: 'top top', end: 'bottom bottom', scrub: reduced ? true : .6, animation: tl });
  gsap.ticker.add(frame);
}
const max = () => document.documentElement.scrollHeight - innerHeight;
const HOLD_AT = [0, 2.6, 1.4, 2.2, 1.5, 2.6];
$$('[data-go]').forEach((el) => el.addEventListener('click', (e) => {
  e.preventDefault(); const i = +el.dataset.go;
  scrollTo({ top: max() * (i ? (i * STEP + HOLD_AT[i]) / tl.duration() : 0), behavior: reduced ? 'auto' : 'smooth' });
}));
document.documentElement.dataset.ready = '1';
