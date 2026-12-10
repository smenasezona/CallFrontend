// Сценарий созвона и транскрипт. Демка сама выбирает случайного говорящего со случайной фразой;
// здесь говорящий и реплика идут по сценарию повестки, а каждая реплика ложится в транскрипт —
// на нём работают «А?», анонимка, «не для протокола» и итоги. Всё вымышлено.

import { $, S, SEED, emit, esc, icon, me, person, rng } from './core.js';

/** Реплики по пунктам повестки (AGENDA в демке). gist — суть для пересказа, to: 'me' — вопрос тебе. */
const SCRIPT = {
  'Что успели': [
    { by: 'katya', text: 'Так, коллеги, по кругу: кто что успел со вторника?', gist: 'Катя открыла круг: кто что успел' },
    { by: 'gosha', text: 'Вы меня слышите? У меня что-то с микрофоном', gist: 'У Гоши барахлил микрофон' },
    { by: 'timur', text: 'Я допилил авторизацию, по факту осталось прикрутить сброс пароля', gist: 'Тимур закончил авторизацию, впереди сброс пароля' },
    { by: 'vika', text: 'Дизайн-система собрана, кнопки и инпуты уже в Фигме. Могу пошарить экран', gist: 'Вика собрала дизайн-систему: кнопки и инпуты в Фигме' },
    { by: 'artem', text: 'Маскот в скафандре готов, анимации тоже. Велосипед изобретать не пришлось', gist: 'Артём доделал маскота в скафандре' },
    { by: 'roma', text: '{me}, а у тебя было время глянуть макет онбординга?', gist: 'Рома спрашивает тебя про макет онбординга', to: 'me', draft: 'Да, макет посмотрен — два комментария прямо в нём' },
    { by: 'lena', text: 'Я переписала тексты на лендинге, стало короче вдвое. {me}, вычитаешь до завтра?', gist: 'Лена сократила тексты лендинга вдвое и просит тебя вычитать', to: 'me', draft: 'Да, вычитаю сегодня вечером',
      commitment: { title: 'Вычитать тексты лендинга', assignees: ['me'], due: 'завтра', reward: 10, kind: 'side' } },
    { by: 'dima', text: 'А я весь день чинил сборку, она падала на CI. Хотя это не моя зона ответственности', gist: 'Дима чинил упавшую сборку на CI' },
    { by: 'dima', text: 'Допишу проверку сборки до завтра, чтобы такое не повторялось', gist: 'Дима допишет проверку сборки',
      commitment: { title: 'Проверка сборки на CI', assignees: ['dima'], due: 'завтра', reward: 25, kind: 'side' } },
    { by: 'katya', text: 'Окей, логично. Давайте зафиксируем и двигаемся дальше', gist: 'По прогрессу всё в порядке' },
  ],
  'Демо фичей': [
    { by: 'katya', text: 'Теперь демо. Тимур, покажешь форму?', gist: 'Перешли к демо, начал Тимур' },
    { by: 'timur', text: 'Форма будет в два шага: сначала почта, потом команда', gist: 'Тимур: форма будет в два шага — почта, потом команда', answers: ['форм', 'шаг'] },
    { by: 'polina', text: 'А если человек закроет вкладку на втором шаге?', gist: 'Полина спросила про закрытую вкладку на втором шаге' },
    { by: 'timur', text: 'Черновик сохраняется, вернёшься — продолжишь с того же места', gist: 'Черновик формы сохраняется' },
    { by: 'artem', text: 'Смотрите, три одинаковых стикера теперь сливаются в один большой', gist: 'Артём показал слияние стикеров' },
    { by: 'sasha', text: 'Вау, а их можно кинуть прямо в того, кто говорит?', gist: 'Саша Ким: стикер можно перетащить на говорящего — да' },
    { by: 'gosha', text: '{me}, глянь потом, как глобус на слабых ноутах', gist: 'Гоша просит тебя проверить глобус на слабых ноутбуках', to: 'me', draft: 'Ок, проверю сегодня на старом макбуке и отпишусь',
      commitment: { title: 'Проверить глобус на слабых ноутбуках', assignees: ['me'], due: 'завтра', reward: 10, kind: 'side' } },
    { by: 'nika', text: 'Метеориты вместо помидоров — это прям хорошо', gist: 'Нике зашли метеориты вместо помидоров' },
  ],
  'Блокеры': [
    { by: 'katya', text: 'Блокеры. У кого что горит?', gist: 'Обсуждали блокеры' },
    { by: 'dima', text: 'Нужен доступ к продовому логированию, без него как без рук', gist: 'Диме нужен доступ к продовым логам' },
    { by: 'kirill', text: 'Дам доступ после созвона, напомни в личке', gist: 'Кирилл выдаст Диме доступ после созвона',
      commitment: { title: 'Выдать Диме доступ к логам', assignees: ['kirill'], due: 'сегодня', reward: 10, kind: 'side' } },
    { by: 'yura', text: 'У меня не сходятся цифры в аналитике, разбираюсь', gist: 'Юра разбирается с цифрами в аналитике' },
    { by: 'lena', text: 'Нам всё ещё не согласовали тексты от юристов', gist: 'Тексты от юристов ещё не согласованы' },
    { by: 'roma', text: 'Юристов беру на себя, дедлайн — пятница', gist: 'Рома дожмёт юристов до пятницы',
      commitment: { title: 'Согласовать тексты с юристами', assignees: ['roma'], due: 'пт', reward: 50, kind: 'main' } },
  ],
  'Планы до финала': [
    { by: 'katya', text: 'Планы до финала. Что делаем к пятнице?', gist: 'Расписали планы до финала' },
    { by: 'timur', text: 'Сброс пароля и тесты на форму', gist: 'Тимур: сброс пароля и тесты формы',
      commitment: { title: 'Сброс пароля и тесты формы', assignees: ['timur'], due: 'пт', reward: 50, kind: 'main' } },
    { by: 'vika', text: 'Добью тёмную тему и отдам Артёму иконки', gist: 'Вика добьёт тёмную тему и отдаст иконки',
      commitment: { title: 'Тёмная тема и иконки', assignees: ['vika'], due: 'чт', reward: 25, kind: 'side' } },
    { by: 'polina', text: '{me}, сможешь собрать сценарий демо для жюри?', gist: 'Полина просит тебя собрать сценарий демо для жюри', to: 'me', draft: 'Смогу, соберу черновик к четвергу',
      commitment: { title: 'Сценарий демо для жюри', assignees: ['me'], due: 'чт', reward: 50, kind: 'main' } },
    { by: 'artem', text: 'Я запишу видео с маскотом для презентации', gist: 'Артём запишет видео с маскотом',
      commitment: { title: 'Видео с маскотом', assignees: ['artem'], due: 'пт', reward: 25, kind: 'side' } },
    { by: 'katya', text: 'Супер. Роадмап обновим на следующей неделе, синканёмся в пятницу', gist: 'Следующий созвон — в пятницу в это же время' },
  ],
};

/** Ответы, на которые анонимка скажет «уже отвечали». */
export const ANSWERED = Object.values(SCRIPT).flat().filter((l) => l.answers);

/* ---------- транскрипт ---------- */
export const transcript = [];
export const startedAt = () => (typeof startTs !== 'undefined' && startTs ? startTs : Date.now());
export const clock = (t) => {
  const s = Math.max(0, Math.floor((t - startedAt()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const topicNow = () => (typeof agIdx !== 'undefined' && typeof AGENDA !== 'undefined' ? AGENDA[Math.min(agIdx, AGENDA.length - 1)].t : 'Что успели');

/** Реплики за [from, to]: не для протокола — схлопнуты в одну строку-разрыв. */
export function window_(from, to = Date.now()) {
  const out = [];
  for (const l of transcript) {
    if (l.t < from || l.t > to) continue;
    const prev = out[out.length - 1];
    if (l.offrecord && !(l.retro && Date.now() - l.retro < STRIKE_MS)) {
      if (prev?.gap) { prev.until = l.t; prev.n++; } else out.push({ gap: true, t: l.t, until: l.t, n: 1 });
    } else out.push(l);
  }
  return out;
}

/** Умное окно: если начинается посреди пункта повестки — тянется к его началу, но не больше чем вдвое. */
export function smartFrom(seconds, now = Date.now()) {
  const from = now - seconds * 1000;
  const first = transcript.find((l) => l.t >= from);
  if (!first) return from;
  const start = transcript.find((l) => l.topic === first.topic)?.t ?? from;
  return Math.max(start, now - seconds * 2000);
}

/* ---------- не для протокола ---------- */
export const OFF = { on: false, until: 0, mine: false };
export const STRIKE_MS = 1300;
export function retroErase(seconds) {
  const from = Date.now() - seconds * 1000;
  let n = 0;
  for (const l of transcript) if (l.t >= from && !l.offrecord) { l.offrecord = true; l.retro = Date.now(); n++; }
  emit('offrecord.retro', { seconds, n });
  return n;
}

/* ---------- говорящий по сценарию ---------- */
const r = rng(`${SEED}-script`);
const SMALLTALK = [
  { by: 'gosha', text: 'Коллеги, давайте по-быстрому, у меня через десять минут ещё созвон' },
  { by: 'nika', text: 'Ты пропадаешь, повтори последнее?' },
  { by: 'sasha', text: 'Кто ведёт заметки? У меня руки заняты' },
  { by: 'yura', text: 'Вернёмся к этому позже, ок?' },
  { by: 'artem', text: 'Синканёмся после созвона, покажу анимации' },
  { by: 'dima', text: 'У тебя микрофон выключен, кстати' },
  { by: 'polina', text: 'Я быстро: в макете поехал отступ' },
  { by: 'lena', text: 'Тут нужна синергия дизайна и текстов' },
];
const cursor = {};

function nextLine() {
  const topic = topicNow();
  const lines = SCRIPT[topic] ?? SCRIPT['Что успели'];
  cursor[topic] ??= 0;
  // Между репликами бывают паузы: в них зачитываются анонимки.
  if (r() < 0.22) return null;
  // Пункт повестки исчерпан, а ведущий не переключил: болтовня не по делу.
  if (cursor[topic] >= lines.length) {
    if (r() < 0.5) return null;
    const small = SMALLTALK[(cursor[topic]++ - lines.length) % SMALLTALK.length];
    return { ...small, gist: 'Поболтали не по повестке', topic };
  }
  const line = lines[cursor[topic]];
  cursor[topic]++;
  return { ...line, topic };
}

export const speak = () => (S.ended ? null : voice(nextLine()));

/** Реплика вне очереди сценария: например, опоздавший здоровается. */
export function voice(line) {
  const found = line && person(line.by);
  const p = found ?? null;
  // По сценарию человеку есть что сказать — он включает микрофон.
  if (p?.muted) { p.muted = false; renderPeople(); } // eslint-disable-line no-undef
  speakingId = p ? p.id : null; // eslint-disable-line no-undef
  globe?.ringsData(p ? [{ lat: p.lat, lng: p.lng }] : []); // eslint-disable-line no-undef
  document.querySelectorAll('.marker, .person, .tile').forEach((m) => m.classList.toggle('speaking', m.dataset.id === speakingId)); // eslint-disable-line no-undef
  if (!p) {
    $('#nowSpeaking').innerHTML = '<span class="q">Никто не говорит</span>';
    hud(); // eslint-disable-line no-undef
    emit('silence', {});
    return;
  }
  const nick = me()?.name || 'ты';
  const text = line.text.replace('{me}', nick);
  const entry = { t: Date.now(), by: p.id, text, gist: line.gist, topic: line.topic ?? topicNow(), to: line.to, draft: line.draft, answers: line.answers, commitment: line.commitment, offrecord: OFF.on };
  transcript.push(entry);
  $('#nowSpeaking').innerHTML = `<div class="bars"><i></i><i></i><i></i></div><b>${esc(p.name)}</b>` +
    (OFF.on ? `<span class="q sh-il">${icon('eye-off')}не для протокола</span>` : `<span class="q">${esc(text)}</span>`);
  hud(); // eslint-disable-line no-undef
  emit('line', entry);
}

export function installMeeting() {
  window.randomSpeaker = speak;
}

export const SEGMENTS = Object.keys(SCRIPT);
