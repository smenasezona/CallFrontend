// Вайб-чек, темы, смена вайба голосованием, барометр, батарейка и «уйти по-английски»
// (спека 6.1). Боты голосуют и выбирают батарейку через сидированный RNG.

import {
  $, $$, S, SEED, VIBE, VIBES, calmer, emit, esc, h, icon, me, on, people, person, personalCeiling,
  play, reducedMotion, rng, toast, vibeIcon, wrap,
} from './core.js';

const STORE = 'shmyak-prejoin';
const BALLOT_MS = 15000;
const PASS = 0.6;
const BATTERY = {
  low: { icon: 'battery-low', name: 'На минималках', short: 'Минимум', hint: 'Без пульс-опросов и подсказок, маскот не садится к тебе. Появится «Уйти по-английски».' },
  mid: { icon: 'battery-medium', name: 'Норм', short: 'Норм', hint: 'Всё как обычно.' },
  high: { icon: 'battery-full', name: 'Заряжен', short: 'Заряжен', hint: 'Зовут в мини-игры и квесты первым.' },
};
const PERKS = {
  office: 'Тихо и по делу · стикеры без звука · метеоритов нет',
  chill: 'Стикеры со звуком · метеориты и звёзды · бинго',
  chaos: 'Громко · горящие метеориты · метеоритный дождь',
};
/** Боты с понятной причиной сидеть на минималках. */
const LOW_BATTERY = ['nika', 'lena', 'yura'];

const label = (v) => VIBE[v].name;
const labelIcon = (v) => `${vibeIcon(v)}${VIBE[v].name}`;

/* ---------- тема ---------- */
export function applyVibe(vibe, animate = false) {
  const set = () => {
    document.documentElement.dataset.vibe = vibe;
    // Ореол глобуса — цвет акцента темы.
    if (typeof globe !== 'undefined' && globe) {
      globe.atmosphereColor(getComputedStyle(document.documentElement).getPropertyValue('--blue').trim());
    }
  };
  if (animate && document.startViewTransition && !reducedMotion()) document.startViewTransition(set);
  else set();
}

function setRoomVibe(vibe, by) {
  if (S.vibe === vibe) return;
  S.vibe = vibe;
  applyVibe(vibe, true);
  emit('vibe.set', { vibe, by });
  refreshBadges();
  renderFun();
  renderChip();
}

/* ---------- pre-join ---------- */
const choice = Object.assign({ vibe: 'chill', battery: 'mid' }, JSON.parse(localStorage.getItem(STORE) || '{}'));

function mountPrejoin() {
  const side = $('.join-side');
  const block = h(`<div>
    <span class="label" id="sh-vibe-l">Вайб-чек: какой созвон ты сегодня вывозишь?</span>
    <div class="sh-vibes" role="radiogroup" aria-labelledby="sh-vibe-l">${VIBES.map((v) => `
      <button type="button" class="sh-vibe" role="radio" data-v="${v}">
        <span class="e">${vibeIcon(v)}</span><b>${VIBE[v].name}</b><small>${PERKS[v]}</small>
      </button>`).join('')}</div>
    <span class="label" id="sh-bat-l">Батарейка</span>
    <div class="sh-seg" role="radiogroup" aria-labelledby="sh-bat-l">${Object.entries(BATTERY).map(([k, b]) => `
      <button type="button" role="radio" data-b="${k}">${icon(b.icon)}${b.name}</button>`).join('')}</div>
    <div class="sh-hint" id="sh-bat-hint"></div>
  </div>`);
  side.insertBefore(block, $('#joinBtn'));

  const paint = () => {
    $$('.sh-vibe', block).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === choice.vibe)));
    $$('[data-b]', block).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.b === choice.battery)));
    $('#sh-bat-hint').textContent = BATTERY[choice.battery].hint;
    localStorage.setItem(STORE, JSON.stringify(choice));
  };
  $$('.sh-vibe', block).forEach((b) => {
    b.onclick = () => { choice.vibe = b.dataset.v; paint(); applyVibe(choice.vibe); };
    // Превью темы при наведении и фокусе.
    b.onmouseenter = b.onfocus = () => applyVibe(b.dataset.v);
    b.onmouseleave = b.onblur = () => applyVibe(choice.vibe);
  });
  $$('[data-b]', block).forEach((b) => (b.onclick = () => { choice.battery = b.dataset.b; paint(); }));
  paint();
  applyVibe(choice.vibe);
}

/* ---------- вход: голоса, подсчёт, раскрытие ---------- */
export function tally(votes) {
  const count = { office: 0, chill: 0, chaos: 0 };
  votes.forEach((v) => count[v]++);
  const top = Math.max(...Object.values(count));
  const leaders = VIBES.filter((v) => count[v] === top);
  // Ничья → самый спокойный из лидеров (VIBES идут от спокойного к громкому).
  return { vibe: leaders[0], count, tie: leaders.length > 1 };
}

function assignPeople() {
  const r = rng(`${SEED}-vibes`);
  people().forEach((p) => {
    if (p.me) {
      S.people[p.id] = { vibe: choice.vibe, battery: choice.battery };
      return;
    }
    const x = r();
    const vibe = x < 0.2 ? 'office' : x < 0.44 ? 'chill' : 'chaos';
    const battery = LOW_BATTERY.includes(p.id) ? 'low' : r() < 0.35 ? 'high' : 'mid';
    S.people[p.id] = { vibe, battery };
  });
}

function reveal() {
  const result = tally(people().map((p) => S.people[p.id].vibe));
  S.vibe = result.vibe;
  emit('vibe.result', result);
  const line = result.tie
    ? `Ничья — берём спокойнее. Сегодня ${label(result.vibe)}`
    : `Сегодня — ${label(result.vibe)}`;
  const node = h(`<div class="sh-reveal" role="dialog" aria-label="Итог вайб-чека">
    <div class="modal">
      <h2>Вайб-чек</h2>
      <div class="sub">${people().length} голосов. Побеждает большинство, при ничьей — что спокойнее.</div>
      <div class="sh-cols">${VIBES.map((v) => `
        <div class="sh-col ${v === result.vibe ? 'win' : ''}">
          <div class="t"><span class="sh-il">${labelIcon(v)}</span><span>${result.count[v]}</span></div>
          <div class="faces">${people().filter((p) => S.people[p.id].vibe === v).map((p, i) => `
            <div class="ava" title="${esc(p.name)}" style="background:${p.color};animation-delay:${0.15 + i * 0.08}s">${esc(initials(p.name))}</div>`).join('')}</div>
        </div>`).join('')}</div>
      <div class="sh-line">${line}</div>
      <button class="btn primary block" style="margin-top:16px">Поехали</button>
    </div>
  </div>`);
  const close = () => { node.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => e.key === 'Escape' && close();
  node.onclick = (e) => (e.target === node || e.target.closest('.btn')) && close();
  document.addEventListener('keydown', onKey);
  document.body.appendChild(node);
  play('vibe_reveal');
  applyVibe(result.vibe, true);
  refreshBadges();
  renderFun();
  renderChip();
  setTimeout(() => node.isConnected && close(), 9000);
  emit('mascot.say', { text: `Вайб-чек: ${VIBES.map((v) => `${VIBE[v].name} — ${result.count[v]}`).join(', ')}. ${line}` });
}

/* ---------- бейджи ---------- */
function badges(id) {
  const p = S.people[id];
  if (!p) return '';
  const shield = calmer(p.vibe, S.vibe) ? `<span title="Личный вайб спокойнее комнаты: в тебя не летят метеориты">${icon('shield')}</span>` : '';
  return `<span class="sh-badges" aria-label="Вайб ${VIBE[p.vibe].name}, батарейка ${BATTERY[p.battery].name}">` +
    `<span title="Вайб: ${VIBE[p.vibe].name}">${vibeIcon(p.vibe)}</span>` +
    `<span title="Батарейка: ${BATTERY[p.battery].name}">${icon(BATTERY[p.battery].icon)}</span>${shield}` +
    (S.afk.has(id) ? `<span class="sh-afk" title="Похоже, не у экрана">${icon('moon')}</span>` : '') + '</span>';
}
function badge(node) {
  const id = node.dataset.id;
  const host = node.classList.contains('tile') ? node : node.querySelector('.nm');
  if (!host) return;
  host.querySelector('.sh-badges')?.remove();
  host.insertAdjacentHTML('beforeend', badges(id));
}
export function refreshBadges() {
  $$('.marker[data-id], .tile[data-id], .person[data-id]').forEach(badge);
}

/* ---------- голосование за смену вайба ---------- */
let ballot = null;

export function propose(target, by = me().id) {
  if (ballot || target === S.vibe) return;
  const r = rng(`${SEED}-ballot-${target}-${Date.now() >> 12}`);
  ballot = { target, by, votes: { [by]: true }, endsAt: Date.now() + BALLOT_MS, timers: [] };
  emit('vibe.propose', { target, by });
  people().filter((p) => !p.me && p.id !== by).forEach((p) => {
    const own = S.people[p.id].vibe;
    const yes = r() < (own === target ? 0.92 : calmer(target, own) ? 0.45 : 0.6);
    ballot.timers.push(setTimeout(() => vote(p.id, yes), 600 + r() * 9000));
  });
  ballot.timers.push(setTimeout(decide, BALLOT_MS));
  ballot.tick = setInterval(renderBallot, 250);
  renderBallot();
}

function vote(id, yes) {
  if (!ballot) return;
  ballot.votes[id] = yes;
  renderBallot();
  if (Object.keys(ballot.votes).length === people().length) setTimeout(decide, 600);
}

function decide() {
  if (!ballot) return;
  const { target, votes } = ballot;
  ballot.timers.forEach(clearTimeout);
  clearInterval(ballot.tick);
  ballot = null;
  $('.sh-ballot')?.remove();
  const yes = Object.values(votes).filter(Boolean).length;
  const total = people().length;
  const passed = yes / total >= PASS;
  emit('vibe.decided', { target, yes, total, passed });
  if (passed) {
    toast(`Вайб сменился: ${label(target)}. За — ${yes} из ${total}`, { tone: 'accent' });
    emit('mascot.say', { text: 'Переодеваюсь! Секунду…', outfit: target });
    setTimeout(() => setRoomVibe(target, 'vote'), 700);
  } else {
    toast(`Остаёмся в вайбе ${label(S.vibe)}: за смену — ${yes} из ${total}, нужно 60%`);
  }
}

function renderBallot() {
  if (!ballot) return;
  let node = $('.sh-ballot');
  if (!node) {
    node = h('<div class="sh-ballot" role="group" aria-label="Голосование за смену вайба"></div>');
    $('#stage').appendChild(node);
  }
  const left = Math.max(0, Math.ceil((ballot.endsAt - Date.now()) / 1000));
  const yes = Object.values(ballot.votes).filter(Boolean).length;
  const mine = ballot.votes[me().id];
  const who = ballot.by === me().id ? 'Ты предлагаешь' : `${esc(person(ballot.by).name)} предлагает`;
  node.innerHTML = `<span class="sh-il">${who}: ${labelIcon(ballot.target)}</span>
    <span class="muted">${left} с</span>
    <span class="bar" title="За: ${yes} из ${people().length}"><i style="width:${(yes / people().length) * 100}%"></i></span>
    <button class="btn" data-y="1" aria-pressed="${mine === true}">За</button>
    <button class="btn" data-y="0" aria-pressed="${mine === false}">Против</button>`;
  node.querySelectorAll('[data-y]').forEach((b) => (b.onclick = () => vote(me().id, b.dataset.y === '1')));
}

/* ---------- вайб-барометр: в Чилле 30 с подряд много реакций → предложить Хаос ---------- */
const reactionTimes = [];
let offered = false;
on('reaction', (e) => {
  reactionTimes.push(e.t);
  const now = e.t;
  while (reactionTimes.length && now - reactionTimes[0] > 30000) reactionTimes.shift();
  if (offered || S.vibe !== 'chill' || ballot) return;
  const buckets = [0, 0, 0];
  reactionTimes.forEach((t) => { const i = Math.floor((now - t) / 10000); if (i < 3) buckets[i]++; });
  if (buckets.every((n) => n >= 4)) {
    offered = true;
    emit('mascot.say', { text: 'Тут явно хаос. Переключим?' });
    const node = h(`<div class="sh-ballot" role="group" aria-label="Вайб-барометр">
      <span class="sh-il">${icon('gauge')}Тут явно хаос. Переключим?</span>
      <button class="btn primary" data-go>Голосовать</button><button class="btn" data-no>Не надо</button></div>`);
    node.querySelector('[data-go]').onclick = () => { node.remove(); propose('chaos'); };
    node.querySelector('[data-no]').onclick = () => node.remove();
    $('#stage').appendChild(node);
    setTimeout(() => node.remove(), 15000);
  }
});

/* ---------- батарейка в комнате и «уйти по-английски» ---------- */
function setBattery(level) {
  S.people[me().id].battery = level;
  emit('battery.set', { level });
  refreshBadges();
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
  emit('mascot.wave', { silent: true });
  $$('[data-id="me"]').forEach((n) => n.classList.add('sh-melting'));
  setTimeout(() => {
    $('#results').classList.remove('hidden');
    $('#results').innerHTML = `<div class="modal"><h2>Ушли по-английски</h2>
      <div class="sub">Без звука выхода. Плитка растаяла, маскот молча помахал.</div>
      <button class="btn primary block" onclick="location.reload()">Вернуться в созвон</button></div>`;
  }, 1400);
}

/* ---------- вкладка «Фичи» и чип в шапке ---------- */
function renderChip() {
  let chip = $('#sh-chip');
  if (!chip) {
    chip = h('<button class="tag" id="sh-chip" title="Вайб комнаты — во вкладке «Фичи»"></button>');
    chip.onclick = () => switchTab('fun'); // eslint-disable-line no-undef
    $('#agendaTag').before(chip);
  }
  chip.innerHTML = labelIcon(S.vibe);
}

function renderFun() {
  let root = $('#sh-fun-vibe');
  if (!root) {
    root = h('<div id="sh-fun-vibe"></div>');
    $('#tab-fun').prepend(root);
  }
  const mine = S.people[me().id];
  const ceiling = personalCeiling();
  root.innerHTML = `<div class="card">
    <h3>Вайб комнаты <span class="badge live sh-il">${labelIcon(S.vibe)}</span></h3>
    <p>Сменить можно только голосованием: 15 секунд, нужно 60% «за».${ceiling !== S.vibe ? ` У тебя потолок — ${label(ceiling)}: звуки и метеориты по нему.` : ''}</p>
    <div class="sh-row">${VIBES.filter((v) => v !== S.vibe).map((v) => `<button class="btn" data-p="${v}">${labelIcon(v)}</button>`).join('')}</div>
  </div>
  <div class="card">
    <h3>Мой вайб и батарейка</h3>
    <p>Личный вайб — твой потолок, он виден всем на плитке.</p>
    <div class="sh-seg" role="radiogroup" aria-label="Мой вайб">${VIBES.map((v) => `<button role="radio" data-mv="${v}" aria-checked="${mine.vibe === v}">${labelIcon(v)}</button>`).join('')}</div>
    <div class="sh-seg" role="radiogroup" aria-label="Батарейка">${Object.entries(BATTERY).map(([k, b]) => `<button role="radio" data-mb="${k}" aria-checked="${mine.battery === k}" title="${b.name}">${icon(b.icon)}${b.short}</button>`).join('')}</div>
  </div>`;
  root.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => propose(b.dataset.p)));
  root.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => {
    mine.vibe = b.dataset.mv;
    emit('vibe.personal', { vibe: mine.vibe });
    refreshBadges();
    renderFun();
  }));
  root.querySelectorAll('[data-mb]').forEach((b) => (b.onclick = () => setBattery(b.dataset.mb)));
  // Слот «Фича из спеки» из демки больше не нужен: фичи здесь.
  $$('#tab-fun .card').forEach((c) => c.querySelector('h3')?.textContent.includes('Фича из спеки') && c.remove());
}

/* ---------- подключение ---------- */
export function install() {
  mountPrejoin();
  wrap('enterRoom', () => {
    assignPeople();
    S.inRoom = true;
    renderQuietButton();
    setTimeout(reveal, 900);
  });
  wrap('markerEl', (node) => { badge(node); });
  wrap('renderGrid', () => $$('.tile[data-id]').forEach(badge));
  wrap('renderPeople', () => $$('.person[data-id]').forEach(badge));
}

export { setRoomVibe, BATTERY };
