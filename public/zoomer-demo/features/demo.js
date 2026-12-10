// Сценарий показа: панель ведущего по клавише D (или ?demo в адресе). Шаги по порядку,
// у каждого — что показать одной кнопкой и что сказать. Пройденные шаги отмечаются.

import { $, $$, S, h, icon, me } from './core.js';
import { open as openHuh } from './huh.js';
import { startBet, startPulse } from './attention.js';
import { lateArrival, playGame } from './games.js';
import { offer } from './quests.js';
import { showResults } from './recap.js';
import { combo } from './stickers.js';
import { checkMe, rollCall } from './throws.js';

const DONE_KEY = 'shmyak-demo-done';
const OPEN_KEY = 'shmyak-demo-open';

/* eslint-disable no-undef -- switchTab, setView, startTs: глобалы демки */
const tab = (t) => switchTab(t);
const cardOf = (title) => $$('#tab-fun .card').find((c) => c.querySelector('h3')?.textContent.startsWith(title));

/** Подсветить элемент: прокрутить к нему и обвести на пару секунд. */
function spot(el) {
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.remove('sh-spot');
  void el.offsetWidth;
  el.classList.add('sh-spot');
  setTimeout(() => el.classList.remove('sh-spot'), 2600);
}

const STEPS = [
  { ch: 'Вход', title: 'Батарейка вместо выбора вайба', room: false,
    say: 'Перед входом только батарейка. «На минималках» — без пульс-опросов и подсказок, и появится «Уйти по-английски».',
    run: () => (S.inRoom ? (tab('fun'), spot($('#sh-fun-battery'))) : spot($('.join-side .sh-seg'))) },
  { ch: 'Вход', title: 'Заходим в созвон', room: false,
    say: 'На входе +10 XP за то, что пришёл вовремя, и объявление: что с прошлой встречи готово, а что в работе.',
    run: () => !S.inRoom && $('#joinBtn').click() },

  { ch: 'Ждём опоздавшего', title: 'Лобби и тотализатор', room: true,
    say: 'Кирилл опаздывает — сцена уходит в лобби. Тотализатор: во сколько он зайдёт, ставки в XP.',
    run: () => playGame() },
  { ch: 'Ждём опоздавшего', title: 'Реакция-дуэль', room: true,
    say: 'Цель появляется в случайном месте — жми быстрее ботов. Клик до появления — минус очко.',
    run: () => playGame('duel') },
  { ch: 'Ждём опоздавшего', title: 'Чья цитата?', room: true,
    say: 'Викторина по фразам с прошлых встреч: угадай, кто это сказал.',
    run: () => playGame('quiz') },
  { ch: 'Ждём опоздавшего', title: 'Кирилл заходит', room: true,
    say: 'Тотализатор рассчитывается, лобби сворачивается, встреча начинается.',
    run: () => lateArrival() },

  { ch: 'Реакции', title: 'Стикеры в невесомости', room: true,
    say: 'На глобусе стикеры притягиваются к планете. Три одинаковых за 2 секунды сливаются в один большой. Стикер можно перетащить на человека.',
    run: () => { if (!$('.sh-picker[aria-label="Стикеры"]')) $('#cReact').click(); setTimeout(combo, 300); } },
  { ch: 'Реакции', title: 'Метеорит «ты тут?»', room: true,
    say: 'Мягкая проверка присутствия. Отбей кликом или Space; в последние полсекунды — парирование и рикошет в бросившего. Не отбил — кратер.',
    run: () => checkMe() },
  { ch: 'Реакции', title: 'Бросить самому', room: true,
    say: 'Метеорит («душно»), звезда (+2 XP) или салют — перетаскиваешь на человека. Три метеорита бесплатно, дальше за XP.',
    run: () => !$('.sh-tray') && $('#sh-throw').click() },
  { ch: 'Реакции', title: 'Перекличка', room: true,
    say: 'Метеорит в каждого: кто не отбил — «похоже, отошёл». Итог — тостом.',
    run: () => rollCall() },

  { ch: 'Внимание', title: '«А?» — что прошло мимо', room: true,
    say: 'Клавиша A: коротко, что сказали за последние секунды, и перемотка к месту.',
    run: () => openHuh() },
  { ch: 'Внимание', title: 'Не для протокола', room: true,
    say: 'Пауза записи или удалить последние 30 секунд задним числом. Кто включил — никому не видно.',
    run: () => !$('.sh-offmenu') && $('#sh-off').click() },
  { ch: 'Внимание', title: 'Анонимный вопрос', room: true,
    say: 'Вопрос переписывается нейтрально, чтобы автора не узнали по стилю, и зачитывается в паузе.',
    run: () => { tab('fun'); spot($('#sh-fun-anon')); setTimeout(() => $('#sh-fun-anon .sh-chip')?.click(), 600); } },
  { ch: 'Внимание', title: 'Бинго созвона', room: true,
    say: 'Клетки отмечаются сами, когда фразу говорят вслух. Линия — XP.',
    run: () => { tab('fun'); spot($('#sh-fun-bingo')); } },
  { ch: 'Внимание', title: 'Ставка на пункт повестки', room: true,
    say: 'Уложимся ли в тему по таймеру? Ставка в XP, банк делят угадавшие. Карточку можно закрыть — ставка останется в игре.',
    run: () => startBet() },
  { ch: 'Внимание', title: 'Таймер повестки', room: true,
    say: 'У каждой темы свой таймер, перебор красным. «Следующая тема» закрывает пункт — и ставка рассчитывается.',
    run: () => { tab('fun'); spot(cardOf('Таймер повестки')); } },
  { ch: 'Внимание', title: 'Пульс-опрос', room: true,
    say: 'Один вопрос, три кнопки, 12 секунд. Сам включается на третьей минуте.',
    run: () => startPulse() },

  { ch: 'Прогресс', title: 'Квест из обещания', room: true,
    say: '«Сделаю к четвергу» вслух становится квестом: свиток летит к исполнителю — принять или передать.',
    run: () => offer({ title: 'Сценарий демо для жюри', assignees: [me().id], due: 'чт', reward: 50, kind: 'main', by: 'lena' }) },
  { ch: 'Прогресс', title: 'Журнал квестов', room: true,
    say: 'Квесты этой встречи и хвосты с прошлой.',
    run: () => tab('quests') },
  { ch: 'Прогресс', title: 'XP и ачивки', room: true,
    say: 'XP за полезное, а не за время говорения. Тратится на метеориты сверх лимита, силовое поле и ставки.',
    run: () => !$('.sh-xppop') && $('#sh-hud').click() },
  { ch: 'Прогресс', title: 'Чистка ковров', room: true,
    say: 'У каждого свой ковёр — выбиваешь пыль. В итогах — самый чистый ковёр.',
    run: () => { tab('fun'); spot(cardOf('Чистка ковров')); } },
  { ch: 'Прогресс', title: 'Шёпот и вид «Экран»', room: true,
    say: 'Шёпот одному человеку, «Глобус», «Сетка» и «Экран» в шапке.',
    run: () => { tab('whisper'); spot($('.seg')); } },

  { ch: 'Финал', title: 'Итоги встречи', room: true,
    say: '«Выйти» открывает итоги: ритм встречи, время, квесты, XP, моменты, анонимки, ставки.',
    run: () => !$('.sh-results') && showResults() },
  { ch: 'Финал', title: 'Вертикальный пересказ', room: true,
    say: 'Ролик 9:16 до 30 секунд в трёх форматах: коротко, мемы, только решения. «Свободный режим» возвращает в созвон.',
    run: () => { if (!$('.sh-results')) showResults(); setTimeout(() => { const b = $('.sh-results [data-play]'); if (b?.getAttribute('aria-label') !== 'Пауза') b?.click(); }, 400); } },
];

const done = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]'));
let panel = null;
let current = 0;

const save = () => localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
const nextIndex = () => STEPS.findIndex((_, i) => !done.has(i));

/** Закрыть всплывашки прошлого шага, чтобы на экране было только новое. */
function tidy(step) {
  if (step.ch !== 'Ждём опоздавшего') $('.sh-lobby .x')?.click();
  if ($('.sh-picker[aria-label="Стикеры"]')) $('#cReact').click();
  if ($('.sh-tray')) $('#sh-throw').click();
  if ($('.sh-offmenu')) $('#sh-off').click();
  if ($('.sh-xppop')) $('#sh-hud').click();
  $('.sh-huh .x')?.click();
}

function show(i) {
  const s = STEPS[i];
  if (s.room && !S.inRoom) return;
  current = i;
  done.add(i);
  save();
  tidy(s);
  setTimeout(s.run, 0);
  render();
}

function render() {
  if (!panel) return;
  const n = done.size;
  let chapter = '';
  const rows = STEPS.map((s, i) => {
    const head = s.ch !== chapter ? `<li class="ch">${(chapter = s.ch)}</li>` : '';
    const locked = s.room && !S.inRoom;
    return `${head}<li class="step${i === current ? ' sh-dcur' : ''}${done.has(i) ? ' sh-ddone' : ''}">
      <button class="mark" data-mark="${i}" aria-label="${done.has(i) ? 'Снять отметку' : 'Отметить показанным'}" aria-pressed="${done.has(i)}">${icon(done.has(i) ? 'circle-check' : 'circle')}</button>
      <button class="go" data-go="${i}" ${locked ? 'disabled title="После входа в созвон"' : ''}>${s.title}</button>
      ${i === current ? `<p>${s.say}</p>` : ''}</li>`;
  }).join('');
  panel.querySelector('.sh-demo-n').textContent = `${n} из ${STEPS.length}`;
  panel.querySelector('.sh-demo-bar i').style.width = `${(n / STEPS.length) * 100}%`;
  const list = panel.querySelector('ol');
  list.innerHTML = rows;
  $$('[data-go]', list).forEach((b) => (b.onclick = () => show(Number(b.dataset.go))));
  $$('[data-mark]', list).forEach((b) => (b.onclick = () => {
    const i = Number(b.dataset.mark);
    if (done.has(i)) done.delete(i); else done.add(i);
    current = i;
    save();
    render();
  }));
  list.querySelector('.sh-dcur')?.scrollIntoView({ block: 'nearest' });
}

function toggle(force) {
  const on = force ?? !panel;
  localStorage.setItem(OPEN_KEY, on ? '1' : '');
  if (!on) { panel?.remove(); panel = null; return; }
  if (panel) return;
  panel = h(`<aside class="sh-demo" aria-label="Сценарий демо">
    <header><b>Сценарий демо</b><span class="sh-demo-n muted"></span>
      <button class="sh-fclose" data-close aria-label="Скрыть (D)" title="Скрыть (D)">${icon('x')}</button></header>
    <div class="sh-demo-bar"><i></i></div>
    <ol></ol>
    <footer><button class="btn primary" data-next>Дальше <kbd>N</kbd></button>
      <button class="btn" data-reset>${icon('rotate-ccw')}Сначала</button></footer>
  </aside>`);
  document.body.appendChild(panel);
  panel.querySelector('[data-close]').onclick = () => toggle(false);
  panel.querySelector('[data-next]').onclick = next;
  panel.querySelector('[data-reset]').onclick = () => { done.clear(); current = 0; save(); render(); };
  current = Math.max(0, nextIndex());
  render();
}

function next() {
  const i = nextIndex();
  if (i < 0) { current = STEPS.length - 1; render(); return; }
  if (STEPS[i].room && !S.inRoom) { current = i; render(); return; }
  show(i);
}

export function installDemo() {
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    if (k === 'd' || k === 'в') toggle();
    else if (panel && (k === 'n' || k === 'т')) next();
  });
  // Шаги, которые ждали входа, становятся доступны.
  const joined = setInterval(() => { if (S.inRoom) { clearInterval(joined); render(); } }, 500);
  if (new URLSearchParams(location.search).has('demo') || localStorage.getItem(OPEN_KEY)) toggle(true);
}
