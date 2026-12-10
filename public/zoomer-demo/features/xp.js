// XP, уровни и ачивки (спека 6.10). HUD в шапке, всплывающие «+5 XP» у места события, ачивки
// крупным тостом с маскотом. XP не дают за время говорения, присутствие и количество реакций.

import { $, ACH, S, achieve, addXP, emit, esc, h, icon, level, me, on, person, resetDemo, short, toast } from './core.js';
import { cloverSVG } from './clover.js';
import { say } from './mascot.js';

const SNIPER_HITS = 3;
const HYPE_STARS = 5;
const QUESTS_FOR_QUESTMAN = 2;
const CAT_MS = 500;
const HEARD_RE = /(слышите|слышно)\?/i;

const history = [];
const count = { hits: 0, stars: 0, quests: 0 };
let pop = null;

/* ---------- HUD ---------- */
function paint(bump = false) {
  const hud = $('#sh-hud');
  if (!hud) return;
  const lv = level();
  hud.querySelector('.lvl').textContent = `Ур. ${lv.n}`;
  hud.querySelector('.bar i').style.width = `${lv.pct}%`;
  hud.querySelector('.bal').textContent = `${S.xp} XP`;
  hud.setAttribute('aria-label', `Уровень ${lv.n}, баланс ${S.xp} XP`);
  if (bump) { hud.classList.remove('bump'); void hud.offsetWidth; hud.classList.add('bump'); }
  if (pop) renderPop();
}

function float({ n, why, at }) {
  const text = `${n > 0 ? '+' : '−'}${Math.abs(n)} XP · ${esc(why)}`;
  const node = h(`<div class="sh-xpfloat ${n < 0 ? 'minus' : ''}">${text}</div>`);
  if (at) {
    node.style.left = `${at.x}px`;
    node.style.top = `${at.y - 24}px`;
    $('#stage').appendChild(node);
  } else {
    const r = $('#sh-hud').getBoundingClientRect();
    node.classList.add('fixed');
    node.style.left = `${r.left + r.width / 2}px`;
    node.style.top = `${r.bottom + 6}px`;
    document.body.appendChild(node);
  }
  setTimeout(() => node.remove(), 1600);
}

function renderPop() {
  const lv = level();
  const left = lv.to - S.earned;
  pop.innerHTML = `
    <div class="sh-xp-head"><b>Уровень ${lv.n}</b><span class="muted">до ${lv.n + 1}-го — ${left} XP</span></div>
    <div class="sh-xp-bar"><i style="width:${lv.pct}%"></i></div>
    <div class="sh-xp-bal"><b>${S.xp} XP</b><span class="muted">на балансе · тратится на метеориты сверх лимита, кристаллы и силовое поле</span></div>
    <h4>За эту встречу</h4>
    ${history.length ? `<ul class="sh-xp-hist">${history.slice(-8).reverse().map((x) => `<li><span class="${x.n < 0 ? 'minus' : 'plus'}">${x.n > 0 ? '+' : '−'}${Math.abs(x.n)}</span>${esc(x.why)}</li>`).join('')}</ul>` : '<p class="muted">Пока ничего. Отбей метеорит или возьми квест.</p>'}
    <h4>Ачивки · ${S.achievements.size} из ${Object.keys(ACH).length}</h4>
    <div class="sh-ach-grid">${Object.entries(ACH).map(([id, a]) => {
      const st = S.achievements.has(id) ? 'got' : S.failed.has(id) ? 'failed' : 'locked';
      const note = st === 'got' ? 'получена' : st === 'failed' ? 'провалена на этой встрече' : a.hint;
      return `<div class="sh-ach ${st}">${icon(st === 'locked' ? 'lock' : a.icon)}<div><b>${a.title}</b><span>${note}</span></div></div>`;
    }).join('')}</div>
    <button class="sh-linkbtn" data-reset>${icon('rotate-ccw')}Сбросить демо: XP и ачивки</button>`;
  pop.querySelector('[data-reset]').onclick = () => {
    resetDemo();
    history.length = 0;
    Object.keys(count).forEach((k) => (count[k] = 0));
    toast('Демо сброшено: XP и ачивки обнулены');
  };
}

function openPop() {
  pop = h('<div class="sh-xppop" role="dialog" aria-label="XP и ачивки"></div>');
  document.body.appendChild(pop);
  const r = $('#sh-hud').getBoundingClientRect();
  pop.style.top = `${r.bottom + 8}px`;
  pop.style.right = `${Math.max(8, innerWidth - r.right)}px`;
  renderPop();
  setTimeout(() => addEventListener('pointerdown', outside), 0);
}
function closePop() {
  pop?.remove();
  pop = null;
  removeEventListener('pointerdown', outside);
}
const outside = (e) => { if (!pop?.contains(e.target) && !e.target.closest('#sh-hud')) closePop(); };

/* ---------- ачивки ---------- */
function showAchievement({ title, hint }) {
  const node = h(`<div class="sh-achtoast" role="status">
    <div class="pic">${cloverSVG()}</div>
    <div><span class="muted">${icon('trophy')}Ачивка</span><b>${esc(title)}</b><span>${esc(hint)}</span></div></div>`);
  document.body.appendChild(node);
  emit('mascot.celebrate', {});
  setTimeout(() => node.classList.add('out'), 4200);
  setTimeout(() => node.remove(), 4600);
}

function track() {
  on('throw.result', (e) => {
    const mine = e.to === me().id;
    if (mine && e.result === 'parry') achieve('parry');
    if (mine && (e.result === 'parry' || e.result === 'deflect') && e.ms < CAT_MS) achieve('cat_reflex');
    if (e.by === me().id && e.result === 'hit' && e.to !== 'mascot' && ['meteor', 'burning', 'probe'].includes(e.kind)) {
      if (++count.hits >= SNIPER_HITS) achieve('sniper');
    }
  });
  on('throw', (e) => { if (e.by === me().id && e.kind === 'star' && ++count.stars >= HYPE_STARS) achieve('hypeman'); });
  on('quest.accepted', (e) => { if (e.by === me().id && ++count.quests >= QUESTS_FOR_QUESTMAN) achieve('questman'); });
  on('line', (l) => {
    if (l.offrecord || S.failed.has('clean_audio') || S.achievements.has('clean_audio') || !HEARD_RE.test(l.text)) return;
    S.failed.add('clean_audio');
    toast(`${icon('mic-off')}«Чистый звук» провален: ${esc(short(person(l.by)))} спрашивает «${esc(l.text.match(/[^.!?]*(слышите|слышно)\?/i)[0].trim())}»`, { ms: 4200 });
    say('Минус «Чистый звук». Зато теперь все друг друга слышат');
    if (pop) renderPop();
  });
}

export function enterXP() {
  const hud = h(`<button class="sh-hud" id="sh-hud" aria-haspopup="dialog">
    <span class="lvl"></span><span class="bar"><i></i></span><b class="bal"></b></button>`);
  $('#agendaTag').before(hud);
  hud.onclick = () => (pop ? closePop() : openPop());
  paint();
  setTimeout(() => addXP(10, 'Вовремя на встрече'), 1200);
}

export function installXP() {
  on('xp', (e) => {
    history.push(e);
    float(e);
    paint(true);
  });
  on('xp.reset', () => paint());
  on('achievement', showAchievement);
  track();
}
