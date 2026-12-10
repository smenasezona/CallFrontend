// Квесты (спека 6.11). Обещание на встрече («сделаю к пятнице») становится квестом: маскот несёт
// свиток исполнителю, тот отвечает «Принять», «Отклонить» или «Передать». Журнал — во вкладке
// «Квесты»; просроченный квест «проклят», но видит это только исполнитель.

import { $, $$, addXP, emit, esc, h, icon, me, on, people, person, short, toast, wrap } from './core.js';
import { mascotCenter, say } from './mascot.js';
import { spotOf, stage } from './stage.js';
import { burst } from './throws.js';

const ACCEPT_MS = 2000;
const OFFER_DELAY_MS = 1500;
const FLIGHT_MS = 900;
const QUEST_LOG_MS = 9000;
const DUES = ['сегодня', 'завтра', 'чт', 'пт', 'без срока'];
const REWARDS = [10, 25, 50, 100];
const MAIN_FROM = 50;

/** Квесты прошлой встречи: из них маскот собирает квест-лог. */
const PREV = [
  { title: 'Собрать референсы', assignees: ['vika'], due: 'пн', reward: 25, status: 'done' },
  { title: 'Поднять стенд', assignees: ['timur'], due: 'вт', reward: 50, status: 'done' },
  { title: 'Тексты для оффера', assignees: ['lena'], due: 'вт', reward: 25, status: 'done' },
  { title: 'Описать события аналитики', assignees: ['me'], due: 'вчера', reward: 50, status: 'active', overdue: true },
  { title: 'Обновить роадмап', assignees: ['roma'], due: 'пт', reward: 50, status: 'active' },
];

export const quests = [];
let next = 1;
let view = 'main';
let formOpen = false;
let offerCard = null;
const pending = [];

const kindOf = (reward) => (reward >= MAIN_FROM ? 'main' : 'side');
const nameOf = (id) => (id === me().id ? 'Ты' : short(person(id)));
const mine = (q) => q.assignees.includes(me().id);

function make(q, prev = false) {
  return { id: `q${next++}`, kind: kindOf(q.reward), accepted: new Set(prev ? q.assignees : []), prev, ...q, status: q.status ?? 'offered' };
}

/* ---------- оффер ---------- */
export function offer(raw) {
  const q = make(raw);
  quests.push(q);
  emit('quest.offered', { id: q.id, title: q.title, assignees: q.assignees });
  render();
  q.assignees.forEach((id, i) => setTimeout(() => deliver(q, id), i * 400));
  return q;
}

/** Маскот несёт свиток к исполнителю. */
function deliver(q, id) {
  if (id === me().id && q.by === me().id) { accept(q, id); return; }
  say(id === me().id ? `Тебе квест: «${q.title}»` : `Квест для ${nameOf(id)}: «${q.title}»`);
  scroll(id);
  if (id === me().id) {
    pending.push(q);
    if (!offerCard) setTimeout(showOffer, FLIGHT_MS);
  } else {
    setTimeout(() => accept(q, id), ACCEPT_MS);
  }
}

function scroll(id) {
  const from = mascotCenter();
  const to = spotOf(id);
  if (!from || !to) return;
  const node = h(`<div class="sh-qscroll">${icon('scroll')}</div>`);
  node.style.left = `${from.x}px`;
  node.style.top = `${from.y - 30}px`;
  stage().appendChild(node);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    node.style.transform = `translate(${to.x - from.x}px, ${to.y - from.y + 30}px) rotate(-12deg)`;
  }));
  setTimeout(() => node.remove(), FLIGHT_MS + 200);
}

function accept(q, id) {
  q.accepted.add(id);
  if (q.status === 'offered') q.status = 'active';
  emit('quest.accepted', { id: q.id, by: id });
  toast(`${icon('scroll')}Квест принят! ${esc(nameOf(id))} · «${esc(q.title)}»`, { tone: 'win' });
  const at = spotOf(id);
  if (at) burst('confetti', at, 22);
  emit('mascot.celebrate', {});
  render();
}

function decline(q, id) {
  q.assignees = q.assignees.filter((x) => x !== id);
  emit('quest.declined', { id: q.id, by: id });
  if (!q.assignees.length) quests.splice(quests.indexOf(q), 1);
  say('Ок, без обид. Свиток обратно в рюкзак');
  render();
}

function transfer(q, from, to) {
  q.assignees = q.assignees.map((x) => (x === from ? to : x));
  emit('quest.transferred', { id: q.id, from, to });
  render();
  deliver(q, to);
}

function showOffer() {
  const q = pending.shift();
  if (!q) return;
  const from = q.by && q.by !== me().id ? ` · предлагает ${esc(short(person(q.by)))}` : '';
  offerCard = h(`<div class="sh-qoffer" role="dialog" aria-label="Квест тебе">
    <div class="sh-qoffer-top">${icon('scroll')}<span class="muted">Квест${from}</span></div>
    <b class="t">${esc(q.title)}</b>
    <div class="meta">Срок: ${esc(q.due)} · Награда: ${q.reward} XP · ${q.kind === 'main' ? 'основной' : 'побочный'}</div>
    <div class="acts">
      <button class="btn primary" data-a="ok">Принять</button>
      <button class="btn" data-a="no">Отклонить</button>
      <button class="btn" data-a="pass">Передать ${icon('arrow-right')}</button>
    </div></div>`);
  document.body.appendChild(offerCard);
  const done = () => { offerCard?.remove(); offerCard = null; if (pending.length) setTimeout(showOffer, 400); };
  offerCard.querySelector('[data-a=ok]').onclick = () => { done(); accept(q, me().id); };
  offerCard.querySelector('[data-a=no]').onclick = () => { done(); decline(q, me().id); };
  offerCard.querySelector('[data-a=pass]').onclick = () => {
    const acts = offerCard.querySelector('.acts');
    acts.innerHTML = `<span class="muted">Кому передать?</span>${people().filter((p) => !p.me && !q.assignees.includes(p.id))
      .map((p) => `<button class="sh-chip" data-to="${p.id}">${esc(short(p))}</button>`).join('')}<button class="sh-chip" data-back>Отмена</button>`;
    $$('[data-to]', acts).forEach((b) => (b.onclick = () => { done(); transfer(q, me().id, b.dataset.to); }));
    acts.querySelector('[data-back]').onclick = () => { offerCard.remove(); offerCard = null; pending.unshift(q); showOffer(); };
  };
  offerCard.querySelector('[data-a=ok]').focus();
}

/* ---------- выполнение ---------- */
export function complete(q) {
  q.status = 'done';
  emit('quest.done', { id: q.id });
  if (mine(q)) addXP(q.reward, `Квест: ${q.title}`);
  else toast(`${icon('circle-check')}Квест выполнен: «${esc(q.title)}»`, { tone: 'win' });
  q.assignees.forEach((id) => { const at = spotOf(id); if (at) burst('confetti', at, 18); });
  emit('mascot.celebrate', {});
  say('Квест выполнен!');
  render();
}

/* ---------- журнал ---------- */
function statusIcon(q) {
  if (q.status === 'done') return `<span class="st done" title="Готово">${icon('circle-check')}</span>`;
  if (q.overdue && mine(q)) return `<span class="st cursed" title="Проклят: срок прошёл">${icon('skull')}</span>`;
  if (q.status === 'offered') return `<span class="st offered" title="Ждёт ответа">${icon('scroll')}</span>`;
  return `<span class="st active" title="В работе">${icon(q.prev ? 'hourglass' : 'circle')}</span>`;
}

function row(q) {
  const who = q.assignees.map((id) => `<span class="${q.accepted.has(id) ? '' : 'wait'}">${esc(nameOf(id))}</span>`).join(', ');
  const cursed = q.overdue && mine(q) && q.status !== 'done';
  const waitingMe = q.status !== 'done' && q.assignees.includes(me().id) && !q.accepted.has(me().id);
  return `<li class="sh-quest ${q.status} ${cursed ? 'cursed' : ''}">
    ${statusIcon(q)}
    <div class="body"><b>${esc(q.title)}</b>
      <span class="meta">${who}${q.assignees.length > 1 ? ' · групповой' : ''} · ${esc(q.due)} · ${q.reward} XP</span>
      ${cursed ? '<span class="curse">Проклят: срок прошёл. Видишь только ты</span>' : ''}</div>
    ${waitingMe ? `<button class="btn" data-answer="${q.id}">Ответить</button>`
      : q.status === 'active' ? `<button class="btn" data-done="${q.id}" title="Как в пульте ведущего">${icon('circle-check')}Готово</button>` : ''}
  </li>`;
}

function render() {
  const tab = $('#tab-quests');
  if (!tab) return;
  const cur = quests.filter((q) => !q.prev && q.kind === view);
  const prev = quests.filter((q) => q.prev && q.kind === view);
  const n = (k) => quests.filter((q) => q.kind === k && q.status !== 'done').length;
  const prevAll = quests.filter((q) => q.prev);
  const doneN = prevAll.filter((q) => q.status === 'done').length;
  tab.innerHTML = `
    <div class="sh-qtop">
      <div class="seg" role="tablist">
        <button role="tab" data-v="main" class="${view === 'main' ? 'active' : ''}">Основные ${n('main') || ''}</button>
        <button role="tab" data-v="side" class="${view === 'side' ? 'active' : ''}">Побочные ${n('side') || ''}</button>
      </div>
      <button class="btn" data-new>${icon('plus')}Квест</button>
    </div>
    ${formOpen ? form() : ''}
    <h4 class="sh-qh">Эта встреча</h4>
    ${cur.length ? `<ul class="sh-qlist">${cur.map(row).join('')}</ul>` : `<p class="muted sh-qempty">${view === 'main' ? 'Основных квестов (от 50 XP) пока нет.' : 'Побочных квестов пока нет.'} Квест появится, когда кто-то пообещает что-то сделать.</p>`}
    <h4 class="sh-qh">С прошлого раза · готово ${doneN} · в работе ${prevAll.length - doneN}</h4>
    ${prev.length ? `<ul class="sh-qlist">${prev.map(row).join('')}</ul>` : '<p class="muted sh-qempty">В этой вкладке с прошлого раза ничего.</p>'}`;
  $$('[data-v]', tab).forEach((b) => (b.onclick = () => { view = b.dataset.v; render(); }));
  tab.querySelector('[data-new]').onclick = () => { formOpen = !formOpen; render(); tab.querySelector('#sh-qtitle')?.focus(); };
  $$('[data-done]', tab).forEach((b) => (b.onclick = () => complete(quests.find((q) => q.id === b.dataset.done))));
  $$('[data-answer]', tab).forEach((b) => (b.onclick = () => {
    const q = quests.find((x) => x.id === b.dataset.answer);
    if (offerCard || pending.includes(q)) return;
    pending.push(q);
    showOffer();
  }));
  if (formOpen) bindForm(tab);
}

function form() {
  return `<form class="sh-qform" id="sh-qform">
    <input class="inp" id="sh-qtitle" maxlength="80" required placeholder="Что сделать" aria-label="Что сделать" autocomplete="off"/>
    <div class="sh-qwho" role="group" aria-label="Исполнители">${people().map((p) =>
      `<button type="button" class="sh-chip" aria-pressed="false" data-who="${p.id}">${esc(p.me ? 'Ты' : short(p))}</button>`).join('')}</div>
    <div class="sh-qrow">
      <label>Срок <select class="inp" id="sh-qdue">${DUES.map((d) => `<option>${d}</option>`).join('')}</select></label>
      <label>Награда <select class="inp" id="sh-qreward">${REWARDS.map((r) => `<option value="${r}" ${r === 25 ? 'selected' : ''}>${r} XP</option>`).join('')}</select></label>
      <button class="btn primary" type="submit">Создать</button>
    </div>
    <div class="hint">От 50 XP — основной квест, меньше — побочный. Несколько исполнителей — групповой.</div>
  </form>`;
}

function bindForm(tab) {
  $$('[data-who]', tab).forEach((b) => (b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
  tab.querySelector('#sh-qform').onsubmit = (e) => {
    e.preventDefault();
    const title = tab.querySelector('#sh-qtitle').value.trim();
    const assignees = $$('[data-who][aria-pressed="true"]', tab).map((b) => b.dataset.who);
    if (!title) return;
    if (!assignees.length) { toast('Выбери хотя бы одного исполнителя'); return; }
    const reward = Number(tab.querySelector('#sh-qreward').value);
    formOpen = false;
    view = kindOf(reward);
    offer({ title, assignees, reward, due: tab.querySelector('#sh-qdue').value, by: me().id });
  };
}

/* ---------- вход ---------- */
export function enterQuests() {
  const btn = h('<button data-tab="quests">Квесты</button>');
  $('.tabs').appendChild(btn);
  btn.onclick = () => { switchTab('quests'); btn.classList.remove('sh-dot'); }; // eslint-disable-line no-undef
  $('#tab-fun').after(h('<div class="tab-body hidden" id="tab-quests"></div>'));
  PREV.forEach((q) => quests.push(make(q, true)));
  render();
  setTimeout(() => {
    const done = PREV.filter((q) => q.status === 'done').length;
    say(`С прошлого раза: готово ${done} · в работе ${PREV.length - done}. Журнал во вкладке «Квесты»`);
    btn.classList.add('sh-dot');
  }, QUEST_LOG_MS);
}

export function installQuests() {
  wrap('switchTab', (_, t) => $('#tab-quests')?.classList.toggle('hidden', t !== 'quests'));
  on('line', (l) => {
    if (!l.commitment || l.offrecord) return;
    setTimeout(() => offer({ ...l.commitment, assignees: l.commitment.assignees.map((id) => (id === 'me' ? me().id : id)), by: l.by }), OFFER_DELAY_MS);
  });
}
