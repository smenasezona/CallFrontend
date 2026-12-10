// Мини-игры, пока ждём (спека 6.12). Кирилл опаздывает: сцена уходит в режим лобби, ведущий —
// тотализатор «во сколько зайдёт», реакцию-дуэль и «Чья цитата?». Кирилл заходит — начатая игра
// честно доигрывается по текущему счёту, банк делится, лобби закрывается.

import { $, $$, S, SEED, addXP, emit, esc, h, icon, me, people, person, pick, rng, short, spendXP, toast } from './core.js';
import { say } from './announce.js';
import { clock, startedAt, voice } from './meeting.js';
import { spotOf } from './stage.js';
import { burst } from './throws.js';

const LATE = 'kirill';
const WAIT_AT_MS = 4000;
const JOIN_AT_S = 85;
const BET_MIN_S = 30;
const BET_MAX_S = 180;
const STAKES = [5, 10, 20, 50];
const BOT_BETS = [
  { by: 'vika', at: 70, stake: 20 },
  { by: 'roma', at: 95, stake: 15 },
  { by: 'katya', at: 90, stake: 10 },
  { by: 'timur', at: 120, stake: 5 },
];
const DUEL_ROUNDS = 5;
const DUEL_WIN_XP = 10;
const QUIZ_XP = 5;
const CLOSE_MS = 4500;

/** Вымышленные цитаты «из прошлых встреч». */
const QUOTES = [
  { text: 'Если работает — не трогай. Если не работает — тоже пока не трогай', by: 'timur' },
  { text: 'Сначала сделаем красиво, а быстро — потом', by: 'vika' },
  { text: 'Я не опаздываю, я прихожу к самому интересному', by: 'kirill' },
  { text: 'Синканёмся — и всё порешаем', by: 'roma' },
  { text: 'А какую метрику мы этим двигаем?', by: 'yura' },
];

const r = rng(`${SEED}-games`);
let late = null;
let waiting = false;
let joined = false;
let lobby = null;
let game = null;
const bets = [];

const t = () => Math.floor((Date.now() - startedAt()) / 1000);
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const nameOf = (id) => (id === me().id ? 'Ты' : short(person(id) ?? late));

/* ---------- лобби ---------- */
function openLobby(tab) {
  if (!lobby) {
    lobby = h(`<div class="sh-lobby" role="region" aria-label="Мини-игры">
      <div class="sh-lobby-head"><div class="who"></div>
        <button class="x" aria-label="Свернуть">${icon('x')}</button></div>
      <div class="sh-lobby-tabs" role="tablist"></div>
      <div class="sh-lobby-body"></div></div>`);
    $('#stage').appendChild(lobby);
    lobby.querySelector('.x').onclick = closeLobby;
    document.body.classList.add('sh-lobby-on');
  }
  show(tab ?? (waiting ? 'bets' : 'duel'));
}

function closeLobby() {
  stopGame();
  lobby?.remove();
  lobby = null;
  document.body.classList.remove('sh-lobby-on');
  renderPill();
}

/** Свёрнутое лобби — таблетка над сценой. */
function renderPill() {
  $('.sh-lobby-pill')?.remove();
  if (!waiting || lobby) return;
  const pill = h(`<button class="sh-lobby-pill">${icon('hourglass')}Ждём ${esc(short(late))} · игры</button>`);
  pill.onclick = () => { pill.remove(); openLobby(); };
  $('#stage').appendChild(pill);
}

function head() {
  if (!lobby) return;
  lobby.querySelector('.who').innerHTML = waiting
    ? `${icon('hourglass')}<b>Ждём ${esc(short(late))}</b><span class="muted">· ${mmss(t())}</span>`
    : `${icon('zap')}<b>Мини-игры</b>`;
  const tabs = [waiting && ['bets', 'Тотализатор'], ['duel', 'Реакция-дуэль'], ['quiz', 'Чья цитата?']].filter(Boolean);
  lobby.querySelector('.sh-lobby-tabs').innerHTML = tabs
    .map(([k, l]) => `<button role="tab" data-g="${k}" aria-selected="${game?.kind === k || (!game && lobby.dataset.tab === k)}">${l}</button>`).join('');
  $$('[data-g]', lobby).forEach((b) => (b.onclick = () => show(b.dataset.g)));
}

function show(tab) {
  if (game && game.kind !== tab) stopGame();
  lobby.dataset.tab = tab;
  head();
  const body = lobby.querySelector('.sh-lobby-body');
  if (tab === 'bets') renderBets(body);
  if (tab === 'duel') renderDuelIntro(body);
  if (tab === 'quiz') startQuiz(body);
}

/* ---------- тотализатор ---------- */
function renderBets(body) {
  const myBet = bets.find((b) => b.by === me().id);
  const pot = bets.reduce((s, b) => s + b.stake, 0);
  const minS = Math.max(BET_MIN_S, t() + 5);
  body.innerHTML = `
    <p class="lead">Во сколько зайдёт ${esc(short(late))}? Ближайший забирает банк, при ничьей делят.</p>
    <ul class="sh-bets">${bets.map((b) => `<li class="${b.by === me().id ? 'mine' : ''}"><b>${esc(nameOf(b.by))}</b><span>${mmss(b.at)}</span><span class="muted">${b.stake} XP</span></li>`).join('')}</ul>
    <div class="sh-pot">Банк: <b>${pot} XP</b></div>
    ${myBet ? '<p class="muted">Ставка принята. Ждём.</p>' : `
    <div class="sh-betform">
      <label>Время <output id="sh-bet-out">${mmss(Math.max(minS, 80))}</output>
        <input type="range" id="sh-bet-at" min="${minS}" max="${BET_MAX_S}" step="5" value="${Math.max(minS, 80)}" /></label>
      <div class="sh-stakes" role="radiogroup" aria-label="Ставка">${STAKES.map((s, i) => `<button role="radio" aria-checked="${i === 1}" data-st="${s}">${s} XP</button>`).join('')}</div>
      <button class="btn primary" data-place>Поставить</button>
    </div>`}`;
  if (myBet) return;
  const range = body.querySelector('#sh-bet-at');
  range.oninput = () => (body.querySelector('#sh-bet-out').textContent = mmss(Number(range.value)));
  $$('[data-st]', body).forEach((b) => (b.onclick = () => $$('[data-st]', body).forEach((x) => x.setAttribute('aria-checked', String(x === b)))));
  body.querySelector('[data-place]').onclick = () => {
    const stake = Number(body.querySelector('[data-st][aria-checked="true"]').dataset.st);
    const at = Number(range.value);
    if (at <= t()) { toast('Это время уже прошло — выбери позже'); return; }
    if (!spendXP(stake, `Ставка на ${mmss(at)}`)) return;
    bets.push({ by: me().id, at, stake });
    emit('bet.placed', { game: 'late', at, stake });
    renderBets(body);
  };
}

function settleBets(at) {
  if (!bets.length) return null;
  const pot = bets.reduce((s, b) => s + b.stake, 0);
  const best = Math.min(...bets.map((b) => Math.abs(b.at - at)));
  const winners = bets.filter((b) => Math.abs(b.at - at) === best);
  const share = Math.floor(pot / winners.length);
  if (winners.some((w) => w.by === me().id)) addXP(share, 'Выигрыш в тотализаторе');
  emit('bet.settled', { game: 'late', at, winners: winners.map((w) => w.by), share });
  return { pot, winners, share };
}

/* ---------- реакция-дуэль ---------- */
function renderDuelIntro(body) {
  body.innerHTML = `
    <p class="lead">Мишень появится в случайном месте — жми по ней быстрее ботов. ${DUEL_ROUNDS} раундов, клик до появления — минус очко.</p>
    <button class="btn primary" data-start>Начать</button>`;
  body.querySelector('[data-start]').onclick = () => startDuel(body);
}

function startDuel(body) {
  game = { kind: 'duel', round: 0, me: 0, bots: 0, timers: [], log: [] };
  body.innerHTML = `<div class="sh-duel-score"></div><div class="sh-arena" tabindex="0" aria-label="Арена дуэли"><span class="sh-arena-hint">Готовься…</span></div><div class="sh-duel-log muted" aria-live="polite"></div>`;
  const arena = body.querySelector('.sh-arena');
  arena.onpointerdown = (e) => duelClick(body, e);
  arena.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); duelClick(body, e); } };
  nextRound(body);
}

function paintDuel(body, note = '') {
  body.querySelector('.sh-duel-score').innerHTML = `Раунд ${Math.min(game.round, DUEL_ROUNDS)}/${DUEL_ROUNDS} · <b>Ты ${game.me}</b> : <b>${game.bots} боты</b>`;
  if (note) body.querySelector('.sh-duel-log').textContent = note;
}

function nextRound(body) {
  if (game.round >= DUEL_ROUNDS) { endDuel(body); return; }
  game.round++;
  game.live = null;
  const arena = body.querySelector('.sh-arena');
  arena.querySelector('.sh-target')?.remove();
  arena.querySelector('.sh-arena-hint').textContent = 'Готовься…';
  paintDuel(body);
  const delay = 1000 + r() * 2000;
  game.timers.push(setTimeout(() => {
    const x = 10 + r() * 80;
    const y = 15 + r() * 70;
    const target = h(`<div class="sh-target" style="left:${x}%;top:${y}%"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#E5544B"/><circle cx="20" cy="20" r="12" fill="#fff"/><circle cx="20" cy="20" r="6" fill="#E5544B"/></svg></div>`);
    arena.querySelector('.sh-arena-hint').textContent = '';
    arena.appendChild(target);
    const bot = pick(r, people().filter((p) => !p.me));
    const botMs = Math.round(250 + r() * 200);
    game.live = { t0: performance.now(), bot, botMs };
    game.timers.push(setTimeout(() => {
      if (!game?.live) return;
      game.bots++;
      game.live = null;
      target.classList.add('gone');
      paintDuel(body, `${short(bot)} быстрее: ${botMs} мс`);
      game.timers.push(setTimeout(() => nextRound(body), 900));
    }, botMs));
  }, delay));
}

function duelClick(body) {
  if (!game || game.kind !== 'duel' || game.round > DUEL_ROUNDS) return;
  if (!game.live) {
    if (body.querySelector('.sh-target')) return;
    game.me--;
    paintDuel(body, 'Рано! Минус очко');
    return;
  }
  const ms = Math.round(performance.now() - game.live.t0);
  game.me++;
  game.live = null;
  body.querySelector('.sh-target')?.classList.add('hit');
  paintDuel(body, `Твоя реакция: ${ms} мс`);
  game.timers.push(setTimeout(() => nextRound(body), 900));
}

function endDuel(body, interrupted = false) {
  game.timers.forEach(clearTimeout);
  const won = game.me > game.bots;
  if (won) addXP(DUEL_WIN_XP, 'Победа в реакции-дуэли');
  emit('game.result', { game: 'duel', me: game.me, bots: game.bots, interrupted });
  const verdict = won ? `Победа! +${DUEL_WIN_XP} XP` : game.me === game.bots ? 'Ничья' : 'Боты быстрее';
  body.innerHTML = `<div class="sh-gameover">${interrupted ? `<span class="muted">Игра прервана: ${esc(short(late))} зашёл</span>` : ''}
    <b>${game.me} : ${game.bots}</b><span>${verdict}</span>
    ${interrupted ? '' : '<button class="btn" data-again>Ещё раз</button>'}</div>`;
  body.querySelector('[data-again]')?.addEventListener('click', () => startDuel(body));
  game = null;
}

/* ---------- «Чья цитата?» ---------- */
function startQuiz(body) {
  game = { kind: 'quiz', i: 0, right: 0, timers: [] };
  quizStep(body);
}

function quizStep(body) {
  if (game.i >= QUOTES.length) { endQuiz(body); return; }
  const q = QUOTES[game.i];
  const others = people().filter((p) => !p.me && p.id !== q.by);
  const opts = [q.by];
  while (opts.length < 4) { const p = pick(r, others).id; if (!opts.includes(p)) opts.push(p); }
  opts.sort(() => r() - 0.5);
  body.innerHTML = `
    <div class="sh-quiz-n muted">Цитата ${game.i + 1} из ${QUOTES.length} · угадано ${game.right}</div>
    <blockquote class="sh-quote">«${esc(q.text)}»</blockquote>
    <div class="sh-quiz-opts">${opts.map((id) => `<button class="btn" data-who="${id}">${esc(short(person(id) ?? late))}</button>`).join('')}</div>`;
  $$('[data-who]', body).forEach((b) => (b.onclick = () => {
    const ok = b.dataset.who === q.by;
    $$('[data-who]', body).forEach((x) => { x.disabled = true; x.classList.toggle('right', x.dataset.who === q.by); });
    if (!ok) b.classList.add('wrong');
    if (ok) { game.right++; addXP(QUIZ_XP, 'Угадана цитата'); }
    game.i++;
    game.timers.push(setTimeout(() => quizStep(body), 1100));
  }));
}

function endQuiz(body, interrupted = false) {
  game.timers.forEach(clearTimeout);
  const crowd = Math.round(2 + r() * 2);
  emit('game.result', { game: 'quiz', right: game.right, of: QUOTES.length, interrupted });
  body.innerHTML = `<div class="sh-gameover">${interrupted ? `<span class="muted">Игра прервана: ${esc(short(late))} зашёл</span>` : ''}
    <b>${game.right} из ${QUOTES.length}</b><span>${game.right ? `+${game.right * QUIZ_XP} XP` : 'В следующий раз повезёт'} · боты в среднем угадали ${crowd} из ${QUOTES.length}</span>
    ${interrupted ? '' : '<button class="btn" data-again>Ещё раз</button>'}</div>`;
  body.querySelector('[data-again]')?.addEventListener('click', () => startQuiz(body));
  game = null;
}

function stopGame(interrupted = false) {
  if (!game) return;
  const body = lobby?.querySelector('.sh-lobby-body');
  if (game.kind === 'duel' && body && game.round > 0) { endDuel(body, interrupted); return; }
  if (game.kind === 'quiz' && body) { endQuiz(body, interrupted); return; }
  game.timers.forEach(clearTimeout);
  game = null;
}

/* ---------- опоздавший ---------- */
function startWaiting() {
  waiting = true;
  emit('wait.start', { id: LATE });
  say(`${short(late)} пока не в звонке. Ждём — тотализатор: во сколько зайдёт?`, 6000);
  BOT_BETS.forEach((b) => bets.push({ ...b }));
  openLobby('bets');
  const tick = setInterval(() => {
    const clockEl = lobby?.querySelector('.who .muted');
    if (!waiting) clearInterval(tick);
    else if (clockEl) clockEl.textContent = `· ${mmss(t())}`;
  }, 1000);
}

function arrive() {
  if (joined) return;
  joined = true;
  waiting = false;
  const at = t();
  PEOPLE.push(late); // eslint-disable-line no-undef
  carpets[late.id] = 55; // eslint-disable-line no-undef
  S.people[late.id] = { vibe: 'chill', battery: 'mid' };
  globe.htmlElementsData([...PEOPLE]); // eslint-disable-line no-undef
  refreshMarkerState(); // eslint-disable-line no-undef
  renderPeople(); // eslint-disable-line no-undef
  renderGrid(); // eslint-disable-line no-undef
  hud(); // eslint-disable-line no-undef
  emit('join', { id: late.id });
  voice({ by: late.id, text: 'Всем привет! Вы меня слышите?', gist: `${short(late)} зашёл и проверил звук` });
  setTimeout(() => { const s = spotOf(late.id); if (s) burst('confetti', s, 26); }, 400);
  const res = settleBets(at);
  if (game) stopGame(true);
  const pot = res ? ` Ближе всех — ${res.winners.map((w) => `${nameOf(w.by)} (${mmss(w.at)})`).join(', ')}, банк ${res.pot} XP` : '';
  say(`О, ${short(late)} зашёл в ${clock(Date.now())}!${pot}`, 7000);
  toast(`${icon('zap')}${esc(short(late))} зашёл!${res ? ` Банк ${res.pot} XP: ${esc(res.winners.map((w) => nameOf(w.by)).join(', '))}` : ''}`, { tone: 'win', ms: 5000 });
  if (lobby) {
    if (lobby.dataset.tab === 'bets') lobby.querySelector('.sh-lobby-body').innerHTML = `<div class="sh-gameover"><b>${esc(short(late))} зашёл в ${mmss(at)}</b><span>${res ? `Банк ${res.pot} XP забирает ${esc(res.winners.map((w) => nameOf(w.by)).join(', '))}` : 'Ставок не было'}</span></div>`;
    head();
    setTimeout(closeLobby, CLOSE_MS);
  } else renderPill();
}

export function playGame(kind) { openLobby(kind); }
export function lateArrival() { if (!waiting) { toast(`${short(late)} уже на встрече`); return; } arrive(); }

export function enterGames() {
  setTimeout(startWaiting, WAIT_AT_MS);
  const wait = setInterval(() => { if (joined) clearInterval(wait); else if (t() >= JOIN_AT_S) arrive(); }, 1000);
}

export function installGames() {
  // Кирилл опаздывает: до входа в комнату его нет среди участников.
  const i = PEOPLE.findIndex((p) => p.id === LATE); // eslint-disable-line no-undef
  if (i >= 0) late = PEOPLE.splice(i, 1)[0]; // eslint-disable-line no-undef
}
