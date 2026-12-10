// Удержание внимания (спека 6.13), без трекинга лица и взгляда. Бинго отмечается настоящей проверкой
// реплик регулярками; ставка — уложимся ли в пункт повестки; пульс-опрос — короткий срез настроения.

import { $, $$, S, SEED, addXP, emit, esc, h, icon, me, on, people, person, rng, short, spendXP, toast, wrap } from './core.js';
import { say } from './announce.js';

/* ---------- бинго ---------- */
const BINGO = [
  { id: 'hear_me', text: 'Вы меня слышите?', re: /меня\s+слышн|меня\s+слышите/iu },
  { id: 'separate', text: 'Вынесем в отдельную встречу', re: /вынес\p{L}*\s+(это\s+)?в\s+отдельн/iu },
  { id: 'sync', text: 'Синканёмся', re: /синк(а|ну)/iu },
  { id: 'mic_off', text: 'У тебя микрофон выключен', re: /микрофон\s+выключ|на\s+мьюте/iu },
  { id: 'fact', text: 'По факту', re: /по\s+факту/iu },
  { id: 'bicycle', text: 'Изобретать велосипед', re: /велосипед/iu },
  { id: 'share', text: 'Пошарь экран', re: /(по)?шар\p{L}*\s+экран/iu },
  { id: 'not_my_zone', text: 'Не моя зона ответственности', re: /зон\p{L}*\s+ответственност/iu },
  { id: 'later', text: 'Вернёмся к этому позже', re: /верн\p{L}*\s+к\s+этому/iu },
  { id: 'lagging', text: 'Ты пропадаешь', re: /пропада/iu },
  { id: 'quick', text: 'Давайте по-быстрому', re: /по-?быстрому/iu },
  { id: 'roadmap', text: 'Роадмап', re: /ро(а|у)дмап/iu },
  { id: 'synergy', text: 'Синергия', re: /синерги/iu },
  { id: 'deadline', text: 'Дедлайн', re: /дедлайн/iu },
  { id: 'colleagues', text: 'Коллеги', re: /коллеги/iu },
  { id: 'fix', text: 'Давайте зафиксируем', re: /зафиксир/iu },
  { id: 'next_week', text: 'На следующей неделе', re: /на\s+следующей\s+неделе/iu },
  { id: 'notes', text: 'Кто ведёт заметки?', re: /заметк/iu },
  { id: 'im_quick', text: 'Я быстро', re: /я\s+быстро/iu },
  { id: 'logical', text: 'Логично', re: /логично/iu },
];
const SIZE = 4;
const LINE_XP = 15;
const FULL_XP = 50;
const norm = (s) => s.toLowerCase().replace(/ё/g, 'е');

const rb = rng(`${SEED}-bingo`);
const card = [...BINGO].map((p) => ({ p, k: rb() })).sort((a, b) => a.k - b.k).slice(0, SIZE * SIZE).map((x) => x.p);
const marks = new Map();
const done = new Set();
const LINES = [
  ...[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => r * SIZE + c)),
  ...[0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => r * SIZE + c)),
  [0, 5, 10, 15],
  [3, 6, 9, 12],
];

function checkBingo(l) {
  if (l.offrecord) return;
  const fresh = [];
  card.forEach((p, i) => {
    if (!marks.has(i) && p.re.test(norm(l.text))) { marks.set(i, { by: l.by, t: l.t }); fresh.push(i); }
  });
  if (!fresh.length) return;
  emit('bingo.mark', { cells: fresh.map((i) => card[i].id), by: l.by });
  const bingoOn = S.vibe !== 'office';
  LINES.forEach((line, n) => {
    if (done.has(n) || !line.every((i) => marks.has(i))) return;
    done.add(n);
    emit('bingo.line', { n });
    if (bingoOn) { addXP(LINE_XP, 'Линия в бинго'); say('Бинго! Линия собрана'); }
  });
  if (marks.size === card.length && !done.has('full')) {
    done.add('full');
    if (bingoOn) addXP(FULL_XP, 'Вся карточка бинго');
  }
  renderBingo(fresh);
}

function renderBingo(fresh = []) {
  const box = $('#sh-fun-bingo');
  if (!box) return;
  if (S.vibe === 'office') {
    box.innerHTML = '<h3>Бинго созвона</h3><p class="hint">В Офисе бинго выключено — переключи вайб на Чилл или Хаос.</p>';
    return;
  }
  const lineCells = new Set([...done].filter((n) => n !== 'full').flatMap((n) => LINES[n]));
  box.innerHTML = `<h3>Бинго созвона <span class="badge live">live</span></h3>
    <div class="hint">Клетки отмечаются сами, когда фразу говорят вслух. Линия — +${LINE_XP} XP, вся карточка — +${FULL_XP} XP.</div>
    <div class="sh-bingo" role="grid" aria-label="Карточка бинго">${card.map((p, i) => {
      const m = marks.get(i);
      const who = m ? `${short(person(m.by) ?? { name: m.by })}` : '';
      return `<div role="gridcell" class="sh-cell ${m ? 'on' : ''} ${lineCells.has(i) ? 'line' : ''} ${fresh.includes(i) ? 'pop' : ''}"
        ${m ? `title="Прозвучало у: ${esc(who)}"` : ''} aria-label="${esc(p.text)}${m ? ', отмечено' : ''}">${esc(p.text)}</div>`;
    }).join('')}</div>
    <div class="hint">Отмечено ${marks.size} из ${card.length} · линий ${[...done].filter((n) => n !== 'full').length}</div>`;
}

/* ---------- плавающие карточки: ставка и пульс ---------- */
function floatCard(id, html) {
  let col = $('.sh-fcards');
  if (!col) { col = h('<div class="sh-fcards"></div>'); $('#stage').appendChild(col); }
  let c = col.querySelector(`#${id}`);
  if (!c) { c = h(`<div class="sh-fcard" id="${id}" role="region"></div>`); col.appendChild(c); }
  c.innerHTML = html;
  return c;
}
const dropCard = (id, ms = 0) => setTimeout(() => $(`#${id}`)?.remove(), ms);

/* ---------- ставка: уложимся ли в пункт повестки ---------- */
const BET_WINDOW_S = 25;
const BET_BOTS = [
  { by: 'katya', side: 'yes', stake: 20 },
  { by: 'timur', side: 'no', stake: 10 },
  { by: 'vika', side: 'yes', stake: 15 },
  { by: 'gosha', side: 'no', stake: 5 },
];
const STAKES = [5, 10, 20, 50];
let bet = null;

export function startBet() {
  if (bet && !bet.result) {
    if (bet.hidden) { bet.hidden = false; renderBet(); } else toast('Ставка уже идёт');
    return;
  }
  // Текущий пункт почти кончился или уже ушёл в минус — ставим на следующий.
  const idx = agLeft > BET_WINDOW_S + 5 ? agIdx : agIdx + 1; // eslint-disable-line no-undef
  if (idx >= AGENDA.length) { toast('Повестка почти закрыта — ставить не на что'); return; } // eslint-disable-line no-undef
  const item = AGENDA[idx].t; // eslint-disable-line no-undef
  bet = { idx, item, bets: [], closesAt: Date.now() + BET_WINDOW_S * 1000, stake: 10, result: null };
  say(`Ставка: уложимся в «${item}» по таймеру?`, 5000);
  emit('bet.open', { item });
  BET_BOTS.forEach((b, i) => setTimeout(() => { if (bet && !bet.result) { bet.bets.push(b); renderBet(); } }, 1200 + i * 1500));
  renderBet();
  const timer = setInterval(() => { if (!bet || bet.result) clearInterval(timer); else renderBet(); }, 1000);
}

function renderBet() {
  if (!bet || bet.hidden) return;
  const open = !bet.result && Date.now() < bet.closesAt;
  const sum = (side) => bet.bets.filter((b) => b.side === side).reduce((s, b) => s + b.stake, 0);
  const mine = bet.bets.find((b) => b.by === me().id);
  const left = Math.max(0, Math.ceil((bet.closesAt - Date.now()) / 1000));
  const list = bet.bets.map((b) => `<li><b>${esc(b.by === me().id ? 'Ты' : short(person(b.by)))}</b><span class="${b.side}">${b.side === 'yes' ? 'Да' : 'Нет'}</span><span class="muted">${b.stake} XP</span></li>`).join('');
  let foot;
  if (bet.result) {
    foot = `<div class="sh-bet-res">${bet.result.side === 'yes' ? 'Уложились!' : 'Не уложились'} ${esc(bet.result.text)}</div>`;
  } else if (open && !mine) {
    foot = `<div class="sh-stakes" role="radiogroup" aria-label="Ставка">${STAKES.map((s) => `<button role="radio" aria-checked="${s === bet.stake}" data-st="${s}">${s}</button>`).join('')}</div>
      <div class="sh-bet-acts"><button class="btn primary" data-side="yes">Да</button><button class="btn" data-side="no">Нет</button><span class="muted">${left} с</span></div>`;
  } else {
    foot = `<div class="muted">${open ? `Ставка принята · приём ещё ${left} с` : 'Ставки закрыты · ждём конца пункта'}</div>`;
  }
  if (!bet.result) {
    foot += `<div class="hint">Пункт закрывается кнопкой «Следующая тема» во вкладке «Фичи». Успели до конца таймера — «Да».</div>`;
  }
  const c = floatCard('sh-bet', `<div class="sh-fhead">${icon('gauge')}<b>Ставка</b><span class="muted">банк ${sum('yes') + sum('no')} XP</span><button class="sh-fclose" data-close aria-label="Закрыть ставку" title="Закрыть">${icon('x')}</button></div>
    <div class="q">Уложимся в «${esc(bet.item)}» по таймеру?</div>
    <ul class="sh-betlist">${list}</ul>${foot}`);
  $('[data-close]', c).onclick = () => {
    bet.hidden = true;
    c.remove();
    if (!bet.result) toast(mine ? 'Ставка закрыта, но остаётся в игре: результат придёт объявлением' : 'Ставка закрыта. Вернуть — кнопкой «Ставка» во вкладке «Фичи»');
  };
  $$('[data-st]', c).forEach((b) => (b.onclick = () => { bet.stake = Number(b.dataset.st); renderBet(); }));
  $$('[data-side]', c).forEach((b) => (b.onclick = () => {
    if (!spendXP(bet.stake, 'Ставка')) return;
    bet.bets.push({ by: me().id, side: b.dataset.side, stake: bet.stake });
    emit('bet.placed', { game: 'agenda', side: b.dataset.side, stake: bet.stake });
    renderBet();
  }));
}

/** Пункт закрыли раньше таймера — «Да»; таймер ушёл в минус на том же пункте — «Нет». */
function watchBet() {
  if (!bet || bet.result) return;
  let side = null;
  if (agIdx > bet.idx) side = 'yes'; // eslint-disable-line no-undef
  else if (agIdx === bet.idx && agLeft <= 0) side = 'no'; // eslint-disable-line no-undef
  if (!side) return;
  const win = bet.bets.filter((b) => b.side === side);
  const lose = bet.bets.filter((b) => b.side !== side);
  const winSum = win.reduce((s, b) => s + b.stake, 0);
  const loseSum = lose.reduce((s, b) => s + b.stake, 0);
  const pay = (b) => b.stake + Math.floor((loseSum * b.stake) / (winSum || 1));
  const mine = win.find((b) => b.by === me().id);
  if (mine) addXP(pay(mine), 'Выигрыш ставки');
  const names = win.map((b) => (b.by === me().id ? 'ты' : short(person(b.by)))).join(', ');
  bet.result = { side, text: win.length ? `· выиграли: ${names}` : '· на этот исход никто не ставил' };
  emit('bet.settled', { game: 'agenda', side, winners: win.map((b) => b.by) });
  say(`${side === 'yes' ? 'Уложились' : 'Не уложились'} в «${bet.item}»! ${win.length ? `Банк делят: ${names}` : ''}`, 6000);
  renderBet();
  dropCard('sh-bet', 8000);
}

/* ---------- пульс-опрос ---------- */
const PULSE = [
  { k: 'up', icon: 'thumbs-up', label: 'Нравится' },
  { k: 'down', icon: 'thumbs-down', label: 'Не очень' },
  { k: 'meh', icon: 'meh', label: 'Всё равно' },
];
const PULSE_MS = 12_000;
let pulse = null;

export function startPulse() {
  if (pulse && !pulse.done) return;
  const rp = rng(`${SEED}-pulse-${Date.now() % 7}`);
  pulse = { votes: {}, done: false };
  emit('pulse.open', {});
  say('Пульс-опрос: как тебе темп встречи?');
  people().filter((p) => !p.me).forEach((p) => {
    const x = rp();
    setTimeout(() => { if (!pulse.done) { pulse.votes[p.id] = x < 0.6 ? 'up' : x < 0.8 ? 'down' : 'meh'; renderPulse(); } }, 800 + rp() * 8000);
  });
  renderPulse();
  setTimeout(finishPulse, PULSE_MS);
}

function renderPulse() {
  const counts = Object.fromEntries(PULSE.map((o) => [o.k, Object.values(pulse.votes).filter((v) => v === o.k).length]));
  const total = Object.values(pulse.votes).length;
  const mine = pulse.votes[me().id];
  const c = floatCard('sh-pulse', `<div class="sh-fhead">${icon('radar')}<b>Пульс</b><span class="muted">ответили ${total} из ${people().length}</span></div>
    <div class="q">Как тебе темп встречи?</div>
    ${!mine && !pulse.done
      ? `<div class="sh-pulse-opts">${PULSE.map((o) => `<button class="btn" data-p="${o.k}">${icon(o.icon)}${o.label}</button>`).join('')}</div>`
      : `<div class="sh-pulse-res">${PULSE.map((o) => `<div class="row ${mine === o.k ? 'mine' : ''}">${icon(o.icon)}<span>${o.label}</span>
          <i style="--w:${total ? (counts[o.k] / total) * 100 : 0}%"></i><b>${counts[o.k]}</b></div>`).join('')}</div>`}`);
  $$('[data-p]', c).forEach((b) => (b.onclick = () => { pulse.votes[me().id] = b.dataset.p; emit('pulse.vote', {}); renderPulse(); }));
}

function finishPulse() {
  if (!pulse || pulse.done) return;
  pulse.done = true;
  const n = (k) => Object.values(pulse.votes).filter((v) => v === k).length;
  emit('pulse.result', { up: n('up'), down: n('down'), meh: n('meh') });
  say(`Пульс: ${n('up')} нравится, ${n('down')} не очень, ${n('meh')} всё равно`, 6000);
  renderPulse();
  dropCard('sh-pulse', 7000);
}

/* ---------- вход ---------- */
const BET_AFTER_JOIN_MS = 12_000;
const PULSE_AT_S = 150;

export function mountBingo() {
  $('#tab-fun').prepend(h('<div class="card" id="sh-fun-bingo"></div>'));
  renderBingo();
}

export function enterAttention() {
  let pulsed = false;
  const iv = setInterval(() => {
    if (pulsed) { clearInterval(iv); return; }
    if ((Date.now() - startTs) / 1000 >= PULSE_AT_S) { pulsed = true; startPulse(); } // eslint-disable-line no-undef
  }, 1000);
}

export function installAttention() {
  on('line', checkBingo);
  on('vibe.set', () => renderBingo());
  on('join', () => setTimeout(() => { if (!bet) startBet(); }, BET_AFTER_JOIN_MS));
  wrap('agendaTick', watchBet);
}
