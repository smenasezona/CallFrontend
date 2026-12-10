// Батарейка (спека 6.1): на входе и во вкладке «Фичи», на минималках — «уйти по-английски».
// Вайб комнаты не выбирается: все фичи работают как в Чилле, цвета — офисные.

import { $, $$, S, SEED, emit, h, icon, me, people, rng, wrap } from './core.js';

const STORE = 'shmyak-prejoin';
const BATTERY = {
  low: { icon: 'battery-low', name: 'На минималках', short: 'Минимум', hint: 'Без пульс-опросов и подсказок. Появится «Уйти по-английски».' },
  mid: { icon: 'battery-medium', name: 'Норм', short: 'Норм', hint: 'Всё как обычно.' },
  high: { icon: 'battery-full', name: 'Заряжен', short: 'Заряжен', hint: 'Зовут в мини-игры и квесты первым.' },
};
/** Боты с понятной причиной сидеть на минималках. */
const LOW_BATTERY = ['nika', 'lena', 'yura'];

/* ---------- pre-join ---------- */
const choice = Object.assign({ battery: 'mid' }, JSON.parse(localStorage.getItem(STORE) || '{}'));

function mountPrejoin() {
  const block = h(`<div>
    <span class="label" id="sh-bat-l">Батарейка</span>
    <div class="sh-seg" role="radiogroup" aria-labelledby="sh-bat-l">${Object.entries(BATTERY).map(([k, b]) => `
      <button type="button" role="radio" data-b="${k}">${icon(b.icon)}${b.name}</button>`).join('')}</div>
    <div class="sh-hint" id="sh-bat-hint"></div>
  </div>`);
  $('.join-side').insertBefore(block, $('#joinBtn'));
  const paint = () => {
    $$('[data-b]', block).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.b === choice.battery)));
    $('#sh-bat-hint').textContent = BATTERY[choice.battery].hint;
    localStorage.setItem(STORE, JSON.stringify({ battery: choice.battery }));
  };
  $$('[data-b]', block).forEach((b) => (b.onclick = () => { choice.battery = b.dataset.b; paint(); }));
  paint();
}

function assignPeople() {
  const r = rng(`${SEED}-battery`);
  people().forEach((p) => {
    const battery = p.me ? choice.battery : LOW_BATTERY.includes(p.id) ? 'low' : r() < 0.35 ? 'high' : 'mid';
    S.people[p.id] = { battery };
  });
}

/* ---------- батарейка в комнате и «уйти по-английски» ---------- */
function setBattery(level) {
  S.people[me().id].battery = level;
  emit('battery.set', { level });
  renderFun();
  renderQuietButton();
}

function renderQuietButton() {
  const low = S.people[me().id]?.battery === 'low';
  let btn = $('#sh-quiet');
  if (low && !btn) {
    btn = h(`<button class="ctl" id="sh-quiet" aria-label="Уйти по-английски">${icon('ghost')}<span class="tip">Уйти по-английски</span></button>`);
    btn.onclick = leaveQuietly;
    $('#cLeave').before(btn);
  } else if (!low && btn) btn.remove();
}

function leaveQuietly() {
  emit('leave.quiet', { id: me().id });
  $$('[data-id="me"]').forEach((n) => n.classList.add('sh-melting'));
  setTimeout(() => {
    $('#results').classList.remove('hidden');
    $('#results').innerHTML = `<div class="modal"><h2>Ушли по-английски</h2>
      <div class="sub">Без звука выхода. Плитка тихо растаяла.</div>
      <button class="btn primary block" onclick="location.reload()">Вернуться в созвон</button></div>`;
  }, 1400);
}

/* ---------- вкладка «Фичи» ---------- */
function renderFun() {
  let root = $('#sh-fun-battery');
  if (!root) {
    root = h('<div id="sh-fun-battery"></div>');
    $('#tab-fun').prepend(root);
  }
  const mine = S.people[me().id];
  root.innerHTML = `<div class="card">
    <h3>Батарейка</h3>
    <p>${BATTERY[mine.battery].hint}</p>
    <div class="sh-seg" role="radiogroup" aria-label="Батарейка">${Object.entries(BATTERY).map(([k, b]) => `<button role="radio" data-mb="${k}" aria-checked="${mine.battery === k}" title="${b.name}">${icon(b.icon)}${b.short}</button>`).join('')}</div>
  </div>`;
  root.querySelectorAll('[data-mb]').forEach((b) => (b.onclick = () => setBattery(b.dataset.mb)));
  // Слот «Фича из спеки» из демки больше не нужен: фичи здесь.
  $$('#tab-fun .card').forEach((c) => c.querySelector('h3')?.textContent.includes('Фича из спеки') && c.remove());
}

/* ---------- подключение ---------- */
export function installBattery() {
  mountPrejoin();
  wrap('enterRoom', () => {
    assignPeople();
    S.inRoom = true;
    renderQuietButton();
    renderFun();
  });
}

export { BATTERY };
