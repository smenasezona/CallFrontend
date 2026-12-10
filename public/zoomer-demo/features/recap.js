// Итоги встречи и вертикальный пересказ (спека 6.14–6.15). Всё собирается из журнала этого прогона:
// событий `log` и транскрипта; реплики не для протокола и стёртые задним числом в пересказ не попадают.

import { $, $$, ACH, S, VIBE, addXP, emit, esc, h, icon, level, log, me, people, person, reducedMotion, short, stub } from './core.js';
import { cloverSVG } from './clover.js';
import { startedAt, transcript } from './meeting.js';
import { complete, quests } from './quests.js';
import { stickerSVG } from './sticker-art.js';

/* ---------- время и слова ---------- */
const since = (t) => Math.max(0, Math.round((t - startedAt()) / 1000));
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const at = (t) => mmss(since(t));
const human = (s) => (s < 60 ? `${s} с` : `${Math.floor(s / 60)} мин${s % 60 ? ` ${s % 60} с` : ''}`);
const plural = (n, [one, few, many]) => {
  const d = n % 10, dd = n % 100;
  if (d === 1 && dd !== 11) return one;
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return few;
  return many;
};
const nameOf = (id) => (id === me().id ? 'Ты' : short(person(id) ?? { name: id }));
const initialsOf = (n) => n.replace(/\(.*\)/, '').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const events = (type) => log.filter((e) => e.type === type);
const plannedS = () => AGENDA.reduce((s, a) => s + a.m, 0); // eslint-disable-line no-undef

/* ---------- пересказ: EDL из транскрипта ---------- */
const RECAP_S = 30;
const WPS = 2.6;
const FORMATS = [
  { id: 'tldr', label: 'Для тех, кого не было' },
  { id: 'memes', label: 'Мемное' },
  { id: 'decisions', label: 'Только решения' },
];
const FUNNY = /слышите|слышно|микрофон|велосипед|синерги|пропадаешь|по-быстрому/i;

const onRecord = () => transcript.filter((l) => !l.offrecord);
const reactionsNear = (t) => log.filter((e) => e.type === 'reaction' && e.t >= t - 1000 && e.t < t + 8000).map((e) => e.sticker);
const words = (text) => text.split(/\s+/).filter(Boolean);
const lineClip = (l) => ({ kind: 'line', by: l.by, text: l.text, t: l.t, dur: Math.min(5, Math.max(2.2, words(l.text).length / WPS)), reactions: reactionsNear(l.t).slice(0, 8) });
const mascotClip = (text, dur = 3) => ({ kind: 'mascot', text, dur });

function decisionsOf(lines) {
  return lines.filter((l) => l.commitment);
}

/** EDL одного формата: интро маскота, клипы, аутро со списком квестов. */
export function recap(format) {
  const lines = onRecord();
  const mins = Math.max(1, Math.round((Date.now() - startedAt()) / 60000));
  const decided = decisionsOf(lines);
  let body = [];
  let intro;
  if (format === 'decisions') {
    intro = decided.length ? `Только решения: ${decided.length} ${plural(decided.length, ['штука', 'штуки', 'штук'])}` : 'Решений не было. Совсем';
    body = decided.slice(0, 6).map(lineClip);
  } else if (format === 'memes') {
    intro = 'Самое смешное за встречу';
    const scored = lines.map((l) => ({ l, score: reactionsNear(l.t).length + (FUNNY.test(l.text) ? 3 : 0) })).filter((x) => x.score > 0);
    body = scored.sort((a, b) => b.score - a.score).slice(0, 4).map((x) => x.l).sort((a, b) => a.t - b.t).map(lineClip);
    const storm = events('storm')[0];
    if (storm) body.push(mascotClip(`${at(storm.t)} — метеоритный шторм. Тема явно затянулась`));
    if (S.failed.has('clean_audio')) body.push(mascotClip('Ачивка «Чистый звук» провалена в первую же минуту'));
  } else {
    intro = decided.length
      ? `Короче, за ${mins} ${plural(mins, ['минуту', 'минуты', 'минут'])} вы решили ${decided.length} ${plural(decided.length, ['вещь', 'вещи', 'вещей'])}…`
      : `Короче, вот что было за ${mins} ${plural(mins, ['минуту', 'минуты', 'минут'])}`;
    const topics = [...new Set(lines.map((l) => l.topic))];
    body = topics.flatMap((topic) => {
      const of = lines.filter((l) => l.topic === topic);
      const pick = of.find((l) => l.commitment) ?? of.find((l) => l.gist) ?? of[0];
      return pick ? [lineClip(pick)] : [];
    }).slice(0, 5);
  }
  const clips = [mascotClip(intro), ...body, { kind: 'outro', dur: 4, quests: quests.filter((q) => !q.prev) }];
  const total = clips.reduce((s, c) => s + c.dur, 0);
  if (total > RECAP_S) clips.forEach((c) => (c.dur = Math.max(1.6, (c.dur * RECAP_S) / total)));
  return clips;
}

/* ---------- плеер 9:16 ---------- */
function clipHTML(c) {
  const subs = (text) => `<div class="sh-subs">${words(text).map((w) => `<span>${esc(w)}</span>`).join(' ')}</div>`;
  if (c.kind === 'line') {
    const p = person(c.by) ?? { name: c.by, color: '#2554CD' };
    return `<div class="sh-clip-line"><div class="sh-big-ava" style="background:${p.color}">${esc(initialsOf(p.name))}<i class="mouth"></i></div>
      <div class="sh-clip-name">${esc(p.me ? 'Ты' : p.name)} · ${at(c.t)}</div>${subs(c.text)}</div>`;
  }
  if (c.kind === 'mascot') return `<div class="sh-clip-mascot"><div class="sh-big-clover">${cloverSVG()}</div>${subs(c.text)}</div>`;
  const list = c.quests.length
    ? c.quests.map((q) => `<li>${icon(q.status === 'done' ? 'circle-check' : 'scroll')}<span><b>${esc(q.title)}</b><small>${esc(q.assignees.map(nameOf).join(', '))} · ${q.reward} XP</small></span></li>`).join('')
    : '<li class="muted">Квестов на этой встрече не было</li>';
  return `<div class="sh-clip-outro"><div class="sh-outro-clover">${cloverSVG()}</div><h4>Квесты</h4><ul>${list}</ul></div>`;
}

function mountPlayer(root) {
  const phone = $('.sh-phone', root);
  const st = { fmt: 'tldr', edl: [], i: 0, tIn: 0, playing: true, last: 0, raf: 0, spawned: new Set() };
  const reduce = reducedMotion();

  const load = (fmt) => {
    st.fmt = fmt;
    st.edl = recap(fmt);
    st.i = 0; st.tIn = 0; st.playing = true;
    $$('[data-fmt]', root).forEach((b) => b.setAttribute('aria-selected', b.dataset.fmt === fmt));
    $('.sh-story-bars', phone).innerHTML = st.edl.map(() => '<i><b></b></i>').join('');
    show();
    emit('recap.play', { format: fmt, clips: st.edl.length });
  };
  const show = () => {
    st.spawned = new Set();
    $('.sh-clip', phone).innerHTML = clipHTML(st.edl[st.i]);
    controls();
  };
  const go = (d) => {
    st.i = Math.max(0, Math.min(st.edl.length - 1, st.i + d));
    st.tIn = 0; st.playing = true;
    show();
  };
  const controls = () => {
    const end = st.i === st.edl.length - 1 && st.tIn >= st.edl[st.i].dur;
    const b = $('[data-play]', root);
    b.innerHTML = icon(end ? 'rotate-ccw' : st.playing ? 'pause' : 'play');
    b.setAttribute('aria-label', end ? 'Сначала' : st.playing ? 'Пауза' : 'Играть');
  };
  const paint = () => {
    const c = st.edl[st.i];
    const k = Math.min(1, st.tIn / c.dur);
    $$('.sh-story-bars b', phone).forEach((b, n) => (b.style.width = `${n < st.i ? 100 : n === st.i ? k * 100 : 0}%`));
    const ws = $$('.sh-subs span', phone);
    const idx = Math.min(ws.length, Math.floor(k * ws.length * 1.12));
    ws.forEach((w, n) => { w.classList.toggle('said', n < idx); w.classList.toggle('now', n === idx); });
    $('.mouth', phone)?.classList.toggle('open', st.playing && idx < ws.length && Math.floor(st.tIn * 7) % 2 === 0);
    (c.reactions ?? []).forEach((id, n) => {
      if (st.spawned.has(n) || k < (n + 1) / (c.reactions.length + 1)) return;
      st.spawned.add(n);
      const b = h(`<span class="sh-pburst" style="left:${18 + ((n * 37) % 64)}%">${stickerSVG(id)}</span>`);
      $('.sh-clip', phone).appendChild(b);
      setTimeout(() => b.remove(), reduce ? 900 : 1800);
    });
    const done = st.edl.slice(0, st.i).reduce((s, x) => s + x.dur, 0) + st.tIn;
    const total = st.edl.reduce((s, x) => s + x.dur, 0);
    $('[data-time]', root).textContent = `${mmss(Math.floor(done))} / ${mmss(Math.round(total))}`;
  };
  const frame = (now) => {
    const dt = st.last ? Math.min(0.1, (now - st.last) / 1000) : 0;
    st.last = now;
    if (st.playing) {
      st.tIn += dt;
      if (st.tIn >= st.edl[st.i].dur) {
        if (st.i < st.edl.length - 1) { st.i++; st.tIn = 0; show(); } else { st.tIn = st.edl[st.i].dur; st.playing = false; controls(); }
      }
    }
    paint();
    st.raf = requestAnimationFrame(frame);
  };

  $$('[data-fmt]', root).forEach((b) => (b.onclick = () => load(b.dataset.fmt)));
  $('[data-prev]', phone).onclick = () => go(-1);
  $('[data-next]', phone).onclick = () => go(1);
  $('[data-play]', root).onclick = () => {
    const end = st.i === st.edl.length - 1 && st.tIn >= st.edl[st.i].dur;
    if (end) { load(st.fmt); return; }
    st.playing = !st.playing;
    controls();
  };
  $('[data-dl]', root).onclick = () => stub('Скачать пересказ');
  load('tldr');
  st.raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(st.raf);
}

/* ---------- карточки итогов ---------- */
function vibeCard(end) {
  const start = startedAt();
  const span = Math.max(1, end - start);
  const x = (t) => ((Math.min(end, Math.max(start, t)) - start) / span) * 600;
  const sets = events('vibe.set');
  let cur = sets.find((e) => e.t <= start)?.vibe ?? sets[0]?.vibe ?? S.vibe;
  const cuts = [{ t: start, vibe: cur }, ...sets.filter((e) => e.t > start).map((e) => ({ t: e.t, vibe: e.vibe }))];
  const segs = cuts.map((c, n) => ({ ...c, until: cuts[n + 1]?.t ?? end }));
  const gaps = [];
  events('offrecord.on').forEach((e) => gaps.push([e.t, log.find((o) => o.type === 'offrecord.off' && o.t > e.t)?.t ?? end]));
  events('offrecord.retro').forEach((e) => gaps.push([e.t - e.seconds * 1000, e.t]));
  const BINS = 40;
  const bins = Array(BINS).fill(0);
  events('reaction').forEach((e) => { if (e.t >= start && e.t <= end) bins[Math.min(BINS - 1, Math.floor(((e.t - start) / span) * BINS))]++; });
  const peak = Math.max(1, ...bins);
  const pts = bins.map((n, k) => `${((k + 0.5) / BINS) * 600},${56 - (n / peak) * 40}`).join(' ');
  const used = [...new Set(segs.map((s) => s.vibe))];
  return `<div class="card sh-rcard sh-rvibe"><h3>${icon('activity')}Вайб встречи</h3>
    <svg viewBox="0 0 600 60" preserveAspectRatio="none" role="img" aria-label="Вайб по времени и плотность реакций">
      ${segs.map((s) => `<rect x="${x(s.t)}" y="8" width="${Math.max(1, x(s.until) - x(s.t))}" height="48" rx="4" fill="${VIBE[s.vibe].color}" opacity=".35"/>`).join('')}
      ${gaps.map(([a, b]) => `<rect x="${x(a)}" y="4" width="${Math.max(3, x(b) - x(a))}" height="56" fill="#6b6b6b" opacity=".85"/>`).join('')}
      <polyline points="0,56 ${pts} 600,56" fill="rgba(255,255,255,.12)" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
    </svg>
    <div class="sh-raxis"><span>0:00</span><span>${at(end)}</span></div>
    <div class="sh-rlegend">${used.map((v) => `<span><i style="background:${VIBE[v].color}"></i>${VIBE[v].name}</span>`).join('')}
      <span><i class="line"></i>реакции · ${events('reaction').length}</span>${gaps.length ? `<span><i style="background:#6b6b6b"></i>не для протокола</span>` : ''}</div></div>`;
}

function questsCard() {
  const list = quests.filter((q) => !q.prev || q.assignees.includes(me().id));
  const st = (q) => (q.status === 'done' ? 'готово' : q.status === 'offered' ? 'ждёт ответа' : q.status === 'declined' ? 'отклонён' : q.overdue ? 'просрочен' : 'в работе');
  const rows = list.map((q) => `<li class="${q.status}"><span><b>${esc(q.title)}</b><small>${esc(q.assignees.map(nameOf).join(', '))} · ${q.reward} XP · ${st(q)}${q.prev ? ' · с прошлого раза' : ''}</small></span>
    ${q.status === 'active' && q.assignees.includes(me().id) ? `<button class="btn" data-done="${q.id}">Отметить выполненным</button>` : q.status === 'done' ? icon('circle-check') : ''}</li>`).join('');
  return `<div class="card sh-rcard" id="sh-rquests"><h3>${icon('scroll')}Квесты</h3>${rows ? `<ul class="sh-rlist">${rows}</ul>` : '<p class="muted">Квестов не было</p>'}</div>`;
}

function xpCard() {
  const xs = events('xp');
  const got = xs.filter((e) => e.n > 0).reduce((s, e) => s + e.n, 0);
  const spent = xs.filter((e) => e.n < 0).reduce((s, e) => s - e.n, 0);
  const by = {};
  xs.filter((e) => e.n > 0).forEach((e) => (by[e.why] = (by[e.why] ?? 0) + e.n));
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const ach = events('achievement');
  const lv = level();
  return `<div class="card sh-rcard" id="sh-rxp"><h3>${icon('zap')}XP и ачивки</h3>
    <div class="sh-rstats"><div><b>+${got}</b><span>заработано</span></div><div><b>${spent}</b><span>потрачено</span></div><div><b>${lv.n}</b><span>уровень · ${S.xp} XP</span></div></div>
    ${top.length ? `<ul class="sh-rlist plain">${top.map(([why, n]) => `<li><span>${esc(why)}</span><b>+${n}</b></li>`).join('')}</ul>` : ''}
    <div class="sh-rach">${ach.map((a) => `<span class="got">${icon(a.icon)}${esc(a.title)}</span>`).join('')}
      ${[...S.failed].map((id) => `<span class="failed">${icon(ACH[id].icon)}${esc(ACH[id].title)}</span>`).join('')}
      ${!ach.length && !S.failed.size ? '<span class="muted">Ачивок на этой встрече нет</span>' : ''}</div></div>`;
}

const KIND = { meteor: ['метеорит', 'метеорита', 'метеоритов'], star: ['звезда', 'звезды', 'звёзд'], crystal: ['кристалл', 'кристалла', 'кристаллов'] };
function moments() {
  const out = [];
  const throws = events('throw').filter((e) => !e.rollcall);
  const groups = [];
  throws.forEach((e) => {
    const g = groups.find((x) => x.to === e.to && x.kind === e.kind && e.t - x.last < 10_000);
    if (g) { g.n++; g.last = e.t; } else groups.push({ to: e.to, kind: e.kind, t: e.t, last: e.t, n: 1 });
  });
  groups.forEach((g) => out.push({ t: g.t, icon: g.kind === 'meteor' ? 'crosshair' : 'star', text: `${g.n} ${plural(g.n, KIND[g.kind] ?? KIND.meteor)} в ${g.to === me().id ? 'тебя' : nameOf(g.to)}` }));
  events('rollcall').forEach((e) => out.push({ t: e.t, icon: 'users', text: `перекличка: ${e.present} из ${e.total}` }));
  events('storm').forEach((e) => out.push({ t: e.t, icon: 'zap', text: 'метеоритный шторм' }));
  const huh = events('huh.open');
  if (huh.length) out.push({ t: huh[0].t, icon: 'rotate-ccw', text: `«А?» — ${huh.length} ${plural(huh.length, ['раз', 'раза', 'раз'])} за встречу` });
  events('catchup.open').forEach((e) => out.push({ t: e.t, icon: 'hourglass', text: 'показали, что было без тебя' }));
  events('offrecord.on').forEach((e) => out.push({ t: e.t, icon: 'eye-off', text: 'пауза не для протокола' }));
  events('offrecord.retro').forEach((e) => out.push({ t: e.t, icon: 'eraser', text: `стёрто из протокола: ${e.n} ${plural(e.n, ['реплика', 'реплики', 'реплик'])}` }));
  events('sticker.combo').forEach((e) => out.push({ t: e.t, icon: 'plus', text: 'три стикера слились в один' }));
  events('join').forEach((e) => out.push({ t: e.t, icon: 'arrow-right', text: `${nameOf(e.id)} зашёл в звонок` }));
  events('game.result').forEach((e) => out.push({ t: e.t, icon: 'gamepad', text: e.game === 'duel' ? `реакция-дуэль ${e.me}:${e.bots}${e.interrupted ? ', прервана' : ''}` : `«Чья цитата?» — ${e.right} из ${e.of}${e.interrupted ? ', прервана' : ''}` }));
  events('bingo.line').forEach((e) => out.push({ t: e.t, icon: 'grid', text: 'линия в бинго' }));
  events('pulse.result').forEach((e) => out.push({ t: e.t, icon: 'radar', text: `пульс: нравится ${e.up}, не очень ${e.down}, всё равно ${e.meh}` }));
  return out.sort((a, b) => a.t - b.t);
}

function momentsCard() {
  const list = moments();
  let carpet = '';
  if (typeof carpets !== 'undefined') { // eslint-disable-line no-undef
    const best = [...people()].sort((a, b) => carpets[a.id] - carpets[b.id])[0]; // eslint-disable-line no-undef
    if (best) carpet = `<li><span class="t">—</span>${icon('star')}<span>самый чистый ковёр — ${esc(nameOf(best.id))}, ${Math.round(100 - carpets[best.id])}%</span></li>`; // eslint-disable-line no-undef
  }
  return `<div class="card sh-rcard"><h3>${icon('star')}Моменты</h3>
    <ul class="sh-rmoments">${list.map((m) => `<li><span class="t">${at(m.t)}</span>${icon(m.icon)}<span>${esc(m.text)}</span></li>`).join('')}${carpet}</ul>
    ${!list.length && !carpet ? '<p class="muted">Спокойная встреча: ни метеоритов, ни штормов</p>' : ''}</div>`;
}

function anonCard() {
  const qs = events('anon.question');
  const read = new Set(events('anon.read').map((e) => e.id));
  const skipped = new Set(events('anon.skip').map((e) => e.id));
  const votes = (id) => events('anon.vote').filter((e) => e.id === id).length;
  const rows = qs.map((q) => `<li><span><b>${esc(q.text)}</b><small>${read.has(q.id) ? 'зачитан' : skipped.has(q.id) ? 'пропущен' : 'не дошла очередь'} · +${votes(q.id)}</small></span></li>`).join('');
  return `<div class="card sh-rcard"><h3>${icon('eye-off')}Анонимные вопросы</h3>${rows ? `<ul class="sh-rlist">${rows}</ul>` : '<p class="muted">Анонимных вопросов не было</p>'}</div>`;
}

function betsCard() {
  const rows = [];
  events('bet.settled').forEach((e) => {
    const mine = log.find((p) => p.type === 'bet.placed' && p.game === e.game && p.t < e.t);
    const won = e.winners.includes(me().id);
    const who = e.winners.length ? e.winners.map(nameOf).join(', ') : 'никто';
    if (e.game === 'late') {
      rows.push(`<li><span><b>Тотализатор: опоздавший зашёл в ${mmss(e.at)}</b><small>банк ${e.share} XP · забрали: ${esc(who)}${mine ? ` · твоя ставка ${mmss(mine.at)}, ${mine.stake} XP` : ''}</small></span>${won ? '<em class="win">выигрыш</em>' : ''}</li>`);
    } else {
      const open = log.filter((p) => p.type === 'bet.open' && p.t < e.t).pop();
      rows.push(`<li><span><b>Ставка: уложимся в «${esc(open?.item ?? 'пункт')}»?</b><small>${e.side === 'yes' ? 'уложились' : 'не уложились'} · выиграли: ${esc(who)}${mine ? ` · твоя ставка ${mine.side === 'yes' ? 'Да' : 'Нет'}, ${mine.stake} XP` : ''}</small></span>${won ? '<em class="win">выигрыш</em>' : ''}</li>`);
    }
  });
  return `<div class="card sh-rcard"><h3>${icon('gauge')}Ставка и тотализатор</h3>${rows.length ? `<ul class="sh-rlist">${rows.join('')}</ul>` : '<p class="muted">Ставок не было</p>'}</div>`;
}

let earlyPaid = false;
function timeCard(end) {
  const took = since(end);
  const plan = plannedS();
  const closed = Math.min(agIdx, AGENDA.length); // eslint-disable-line no-undef
  let text;
  if (took > plan) {
    text = `Встреча вышла за время на ${human(took - plan)} — бонус за раннее окончание не начислен`;
  } else if (closed >= AGENDA.length) { // eslint-disable-line no-undef
    text = `Закончили раньше плана на ${human(plan - took)} — +20 XP всем`;
    if (!earlyPaid) { earlyPaid = true; addXP(20, 'Встреча закончилась раньше плана'); }
  } else {
    text = `Ушли раньше, закрыто пунктов: ${closed} из ${AGENDA.length}. Бонус за раннее окончание — только когда повестка пройдена`; // eslint-disable-line no-undef
  }
  return `<div class="card sh-rcard"><h3>${icon('hourglass')}Время</h3>
    <div class="sh-rstats"><div><b>${mmss(took)}</b><span>длилась</span></div><div><b>${mmss(plan)}</b><span>по плану</span></div><div><b>${closed}/${AGENDA.length}</b><span>пунктов закрыто</span></div></div>
    <p class="${took > plan ? 'over' : ''}">${text}</p></div>`; // eslint-disable-line no-undef
}

/* ---------- экран ---------- */
let stopPlayer = null;

export function showResults() {
  S.ended = true;
  document.body.classList.add('sh-ended');
  const end = Date.now();
  emit('meeting.end', { at: since(end) });
  $('.sh-results')?.remove();
  const root = h(`<div class="sh-results sh-sub-${S.vibe}" role="dialog" aria-label="Итоги встречи">
    <header class="sh-rhead"><div><h2>Синк по хакатону · итоги</h2>
      <div class="muted">${at(end)} · ${people().length} ${plural(people().length, ['участник', 'участника', 'участников'])} · вайб ${VIBE[S.vibe].name}</div></div>
      <div class="sh-row"><button class="btn" data-replay>${icon('rotate-ccw')}Пересмотреть встречу</button>
        <button class="btn" data-free>Свободный режим</button><button class="btn primary" data-share>Поделиться</button></div></header>
    <div class="sh-rbody">
      <section class="sh-rplayer">
        <div class="sh-rfmt" role="tablist">${FORMATS.map((f) => `<button role="tab" data-fmt="${f.id}">${f.label}</button>`).join('')}</div>
        <div class="sh-phone"><div class="sh-story-bars"></div><div class="sh-clip"></div>
          <button class="sh-tap prev" data-prev aria-label="Предыдущий клип"></button><button class="sh-tap next" data-next aria-label="Следующий клип"></button></div>
        <div class="sh-pctl"><button class="sh-pbtn" data-play></button><span data-time>0:00</span><button class="btn" data-dl>${icon('download')}Скачать</button></div>
      </section>
      <section class="sh-rcards">${vibeCard(end)}${timeCard(end)}${questsCard()}${xpCard()}${momentsCard()}${anonCard()}${betsCard()}</section>
    </div></div>`);
  document.body.appendChild(root);
  stopPlayer = mountPlayer(root);
  const bindQuests = () => $$('[data-done]', root).forEach((b) => (b.onclick = () => {
    complete(quests.find((q) => q.id === b.dataset.done));
    $('#sh-rquests', root).outerHTML = questsCard();
    $('#sh-rxp', root).outerHTML = xpCard();
    bindQuests();
  }));
  bindQuests();
  $('[data-replay]', root).onclick = () => location.reload();
  $('[data-share]', root).onclick = () => stub('Поделиться итогами');
  $('[data-free]', root).onclick = () => {
    stopPlayer?.();
    root.remove();
    S.ended = false;
    document.body.classList.remove('sh-ended');
    emit('meeting.free', {});
  };
}

export function installRecap() {
  $('#cLeave').onclick = showResults;
}
