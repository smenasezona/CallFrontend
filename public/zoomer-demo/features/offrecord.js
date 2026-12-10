// «Не для протокола» (спека 6.8): пауза записи, включается сразу, кто включил — не видно. Реплики
// в паузе не попадают ни в субтитры, ни в «А?», ни в итоги. Задним числом можно вычеркнуть последние
// 30 с или минуту. Пауза — 5 минут встречи; демка ускорена, поэтому здесь 30 секунд.

import { $, emit, h, icon, toast } from './core.js';
import { setMood, say } from './mascot.js';
import { OFF, retroErase } from './meeting.js';

const SPAN_MS = 30_000;
const PEEK_MS = 10_000;

let menu = null;
let timer = 0;
let peeked = false;

const left = () => Math.max(0, Math.ceil((OFF.until - Date.now()) / 1000));

function start(mine = true) {
  OFF.on = true;
  OFF.mine = mine;
  OFF.until = Date.now() + SPAN_MS;
  peeked = false;
  setMood('offrecord');
  say('Ничего не слышу, ничего не пишу');
  emit('offrecord.on', {});
  $('#sh-off').classList.add('on');
  clearInterval(timer);
  timer = setInterval(tickOff, 250);
  tickOff();
}

function stop() {
  if (!OFF.on) return;
  OFF.on = false;
  clearInterval(timer);
  setMood(null);
  $('.sh-offbar')?.remove();
  $('#sh-off').classList.remove('on');
  say('Протокол снова пишется');
  emit('offrecord.off', {});
}

function extend() {
  OFF.until = Math.max(OFF.until, Date.now()) + SPAN_MS;
  peeked = false;
  setMood('offrecord');
  toast('Пауза продлена');
}

function tickOff() {
  if (Date.now() >= OFF.until) { stop(); return; }
  if (!peeked && OFF.until - Date.now() <= PEEK_MS) {
    peeked = true;
    setMood('peek');
    toast('Протокол возвращается через 10 секунд');
  }
  let bar = $('.sh-offbar');
  if (!bar) {
    bar = h(`<div class="sh-offbar" role="status"><span class="sh-il">${icon('eye-off')}Не для протокола · <b data-left></b></span>
      <button class="btn" data-more>Ещё 30 с</button><button class="btn" data-stop hidden>Вернуть протокол</button></div>`);
    bar.querySelector('[data-more]').onclick = extend;
    bar.querySelector('[data-stop]').onclick = stop;
    $('#stage').appendChild(bar);
  }
  const s = left();
  bar.querySelector('[data-left]').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  bar.querySelector('[data-stop]').hidden = !OFF.mine;
}

function openMenu() {
  menu = h(`<div class="sh-picker sh-offmenu" role="menu" aria-label="Не для протокола">
    <button role="menuitem" data-a="on">${icon('eye-off')}${OFF.on ? 'Вернуть протокол' : 'Не для протокола — сейчас'}</button>
    <button role="menuitem" data-a="30">${icon('eraser')}Удалить последние 30 с из протокола</button>
    <button role="menuitem" data-a="60">${icon('eraser')}Удалить последнюю минуту</button>
    <div class="sh-phint">Кто включил паузу, никому не видно.</div></div>`);
  document.body.appendChild(menu);
  const rect = $('#sh-off').getBoundingClientRect();
  menu.style.left = `${Math.max(8, rect.left + rect.width / 2 - 150)}px`;
  menu.style.bottom = `${innerHeight - rect.top + 12}px`;
  menu.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
    const a = b.dataset.a;
    closeMenu();
    if (a === 'on') { if (OFF.on) stop(); else start(); return; }
    const n = retroErase(Number(a));
    toast(n ? `Вычеркнули из протокола: ${n} ${n === 1 ? 'реплику' : n < 5 ? 'реплики' : 'реплик'}` : 'За это время ничего не говорили');
  }));
  menu.querySelector('button').focus();
  setTimeout(() => addEventListener('pointerdown', outside), 0);
}
function closeMenu() {
  menu?.remove();
  menu = null;
  removeEventListener('pointerdown', outside);
}
const outside = (e) => { if (!menu?.contains(e.target) && !e.target.closest('#sh-off')) closeMenu(); };

export function enterOffrecord() {
  const btn = h(`<button class="ctl" id="sh-off" aria-label="Не для протокола">${icon('eye-off')}<span class="tip">Не для протокола</span></button>`);
  $('#sh-throw').after(btn);
  btn.onclick = () => (menu ? closeMenu() : openMenu());
}
