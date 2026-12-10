// Анонимка (спека 6.7): вопрос без автора. Мок-«мозг» проверяет четыре ветки — нападка на человека,
// «уже отвечали», слишком мало людей для анонимности, обезличивание текста. Очередь с голосами видят
// все; маскот зачитывает вопрос в ближайшей паузе. В журнал вопрос попадает без автора.

import { $, $$, SEED, emit, esc, h, icon, on, people, rng } from './core.js';
import { ANSWERED, clock, transcript } from './meeting.js';
import { rewindTo } from './huh.js';
import { say } from './mascot.js';

const MIN_PEOPLE = 4;
const STOP = ['душн', 'туп', 'бесит', 'достал', 'идиот', 'дурак', 'ленив', 'токсичн', 'бездар', 'кринжов'];
const SLANG = ['бро', 'чел', 'типа', 'ну', 'имхо', 'короче', 'кароч', 'плиз', 'пж'];
const CHIPS = ['зачем нам третий экран???', 'а форма будет в два шага?', 'почему лёша такой душный'];

const r = rng(`${SEED}-anon`);
const queue = [];
let next = 1;
let lastRead = 0;

/** Мок-«мозг»: настоящая простая логика, без сети. */
export const MockBrain = {
  anonymize(raw, roomSize = people().length) {
    const text = raw.trim();
    if (!text) return { kind: 'empty' };
    const low = text.toLowerCase();
    if (STOP.some((w) => low.includes(w))) {
      return { kind: 'refuse', reply: 'Вопрос про человека, а не про дело. Переформулируешь?' };
    }
    const answer = ANSWERED.map((a) => ({ a, said: transcript.find((l) => l.answers === a.answers && !l.offrecord) }))
      .find(({ a, said }) => said && a.answers.every((k) => low.includes(k)));
    if (answer) return { kind: 'answered', line: answer.said };
    if (roomSize < MIN_PEOPLE) return { kind: 'few', reply: 'Втроём анонимность — фейк. Спроси прямо' };
    return { kind: 'ok', before: text, after: clean(text) };
  },
};

function clean(text) {
  let s = text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '');
  const words = s.split(/\s+/)
    .map((w) => (w.replace(/[^\p{L}]/gu, '').length > 1 && w === w.toUpperCase() ? w.toLowerCase() : w)).filter((w) => !SLANG.includes(w.toLowerCase().replace(/[^\p{L}]/gu, '')));
  s = words.join(' ').replace(/\s+([,.!?])/g, '$1').replace(/[?!]{2,}/g, '?').replace(/[.,!\s]+$/, '').replace(/^[,.!?\s]+/, '').trim();
  if (!s.endsWith('?')) s += '?';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------- очередь ---------- */
function add(text) {
  const q = { id: next++, text, votes: 1, mine: true, at: Date.now(), read: false };
  queue.push(q);
  emit('anon.question', { id: q.id, text });
  // Боты плюсуют постепенно.
  const fans = people().filter((p) => !p.me && r() < 0.45);
  fans.forEach((p, i) => setTimeout(() => { q.votes++; emit('anon.vote', { id: q.id }); renderQueue(); }, 1500 + i * (900 + r() * 1800)));
  renderQueue();
}

function read(q) {
  q.read = true;
  lastRead = Date.now();
  say(`Анонимный вопрос: «${q.text}»`, 7000);
  emit('anon.read', { id: q.id, text: q.text });
  renderQueue();
}

function renderQueue() {
  const list = $('#sh-anon-queue');
  if (!list) return;
  const sorted = [...queue].sort((a, b) => Number(a.read) - Number(b.read) || b.votes - a.votes);
  list.innerHTML = sorted.length ? sorted.map((q) => `
    <div class="sh-q ${q.read ? 'read' : ''}">
      <button class="vote" data-v="${q.id}" aria-pressed="${q.voted || q.mine}" ${q.mine ? 'disabled title="Твой голос уже учтён"' : ''}>+${q.votes}</button>
      <span class="tx">${esc(q.text)}</span>
      ${q.read ? '<span class="muted">зачитан</span>' : `<span class="host"><button class="btn" data-read="${q.id}">Зачитать сейчас</button><button class="btn" data-skip="${q.id}">Пропустить</button></span>`}
    </div>`).join('') : '<p class="muted">Вопросов пока нет.</p>';
  $$('[data-v]', list).forEach((b) => (b.onclick = () => {
    const q = queue.find((x) => x.id === Number(b.dataset.v));
    if (q.voted || q.mine) return;
    q.voted = true;
    q.votes++;
    renderQueue();
  }));
  $$('[data-read]', list).forEach((b) => (b.onclick = () => read(queue.find((x) => x.id === Number(b.dataset.read)))));
  $$('[data-skip]', list).forEach((b) => (b.onclick = () => { const q = queue.find((x) => x.id === Number(b.dataset.skip)); q.read = true; emit('anon.skip', { id: q.id }); renderQueue(); }));
}

/* ---------- форма ---------- */
function submit(raw, roomSize) {
  const out = $('#sh-anon-out');
  const res = MockBrain.anonymize(raw, roomSize);
  if (res.kind === 'empty') return;
  if (res.kind === 'refuse' || res.kind === 'few') {
    out.innerHTML = `<div class="sh-anon-reply warn">${esc(res.reply)}</div>`;
    return;
  }
  if (res.kind === 'answered') {
    out.innerHTML = `<div class="sh-anon-reply"><b>${esc(nameOf(res.line.by))} отвечал на ${clock(res.line.t)}:</b> «${esc(res.line.text)}»
      <button class="btn" data-rewind>Перемотать туда</button></div>`;
    out.querySelector('[data-rewind]').onclick = () => rewindTo(res.line.t);
    return;
  }
  $('#sh-anon-input').value = '';
  out.innerHTML = `<div class="sh-anon-morph"><s>${esc(res.before)}</s><span>${icon('arrow-right')}</span><b>${esc(res.after)}</b></div>`;
  setTimeout(() => add(res.after), 900);
}
const nameOf = (id) => people().find((p) => p.id === id)?.name ?? id;

export function mountAnon() {
  const card = h(`<div class="card" id="sh-fun-anon">
    <h3>Анонимный вопрос <span class="badge live">live</span></h3>
    <form class="sh-anon-form" id="sh-anon-form">
      <input class="inp" id="sh-anon-input" autocomplete="off" maxlength="200" placeholder="Спроси то, что неловко спросить вслух" aria-label="Анонимный вопрос" />
      <button class="btn primary" type="submit">Отправить</button>
    </form>
    <div class="sh-chips">${CHIPS.map((c) => `<button class="sh-chip" type="button">${esc(c)}</button>`).join('')}</div>
    <div id="sh-anon-out" aria-live="polite"></div>
    <div class="hint">Сервер видит отправителя в момент отправки, но нигде не сохраняет.</div>
    <div class="sh-anon-queue" id="sh-anon-queue"></div>
    <button class="sh-linkbtn" type="button" data-three>Пульт: анонимка при трёх людях</button>
  </div>`);
  card.querySelector('#sh-anon-form').onsubmit = (e) => { e.preventDefault(); submit($('#sh-anon-input').value); };
  $$('.sh-chip', card).forEach((c) => (c.onclick = () => { $('#sh-anon-input').value = c.textContent; submit(c.textContent); }));
  card.querySelector('[data-three]').onclick = () => submit($('#sh-anon-input').value || 'что по срокам релиза?', 3);
  $('#tab-fun').prepend(card);
  renderQueue();
}

export function installAnon() {
  // В паузе маскот зачитывает самый заплюсованный вопрос.
  on('silence', () => {
    const top = queue.filter((q) => !q.read).sort((a, b) => b.votes - a.votes)[0];
    if (top && Date.now() - top.at > 6000 && Date.now() - lastRead > 15_000) read(top);
  });
}

