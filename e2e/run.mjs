// E2E прогон: создать встречу, войти двоим из разных контекстов, звук входа, реакция, чат,
// демонстрация экрана и ширина списка участников, страница записи, камера выключена, выход и
// возврат. Нужен Google Chrome и запущенные LiveKit + web.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE ?? 'http://localhost:3001';
const SHOTS = path.join(process.cwd(), 'e2e', 'shots');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// Проверка с логом: прогон падает с понятным сообщением, а не просто печатает значение.
// expected: строка/число для точного сравнения или функция (actual) => boolean.
function check(label, actual, expected) {
  log(label, JSON.stringify(actual));
  if (typeof expected === 'function') {
    assert.ok(expected(actual), `${label}: неожиданное значение ${JSON.stringify(actual)}`);
  } else {
    assert.equal(actual, expected, `${label}: ожидалось ${JSON.stringify(expected)}`);
  }
}

fs.mkdirSync(SHOTS, { recursive: true });

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false });
  log('shot', name);
}

async function clickByText(page, selector, text) {
  const handle = await page.evaluateHandle(
    (sel, txt) =>
      [...document.querySelectorAll(sel)].find((el) => el.textContent?.trim().includes(txt)) ??
      null,
    selector,
    text,
  );
  const el = handle.asElement();
  if (!el) throw new Error(`no element ${selector} with text "${text}"`);
  await el.click();
}

async function joinAs(context, roomId, name) {
  const page = await context.newPage();
  await page.setViewport({ width: 1366, height: 820 });
  page.on('pageerror', (e) => log(`[${name} pageerror]`, e.message));
  // Звук входа участника синтезируется осцилляторами (lib/join-sound.ts), больше их на странице
  // никто не запускает: считаем запуски, по одному на ноту.
  await page.evaluateOnNewDocument(() => {
    window.__joinSoundNotes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.__joinSoundNotes += 1;
      return start.apply(this, args);
    };
  });
  await page.goto(`${BASE}/${roomId}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.lk-prejoin', { timeout: 20000 });
  await sleep(1500);
  await shot(page, `${name}-1-prejoin`);
  const nameInput = await page.$('.lk-prejoin input#username, .lk-prejoin input[type="text"]');
  if (!nameInput) throw new Error('name input not found');
  await nameInput.click({ clickCount: 3 });
  await nameInput.type(name);
  await clickByText(page, 'button', 'Присоединиться');
  await page.waitForSelector('.lk-control-bar', { timeout: 30000 });
  await sleep(4000);
  await shot(page, `${name}-2-in-room`);
  return page;
}

const header = (page) => page.evaluate(() => document.querySelector('header')?.innerText);
const joinSoundNotes = (page) => page.evaluate(() => window.__joinSoundNotes);

// Страница записи (app/recorder): её открывает Chrome egress LiveKit и записывает окно. Здесь
// вместо egress обычный токен участника: страница ничего не публикует и свою плитку не рисует,
// для остальных это третий участник «Запись». url передаём, как egress, хотя страница его не
// читает: подключается к LIVEKIT_WS_URL.
async function openRecorder(context, roomId) {
  const res = await fetch(`${BASE}/api/rooms/${roomId}/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Запись' }),
  });
  assert.equal(res.status, 200, `токен для страницы записи: ${res.status}`);
  const session = await res.json();
  const page = await context.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  const signals = [];
  page.on('console', (m) => signals.push(m.text()));
  page.on('pageerror', (e) => log('[recorder pageerror]', e.message));
  const query = new URLSearchParams({ layout: 'speaker', url: session.url, token: session.token });
  await page.goto(`${BASE}/recorder?${query}`, { waitUntil: 'networkidle0' });
  return { page, signals };
}

// Имена на плитках страницы записи, по порядку
const recorderNames = (page, selector = '.lk-participant-tile') =>
  page.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel)].map(
        (tile) => tile.querySelector('.lk-participant-name')?.textContent ?? '',
      ),
    selector,
  );

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: [
    '--use-fake-ui-for-media-stream',
    // Две фейковые камеры (fake_device_0 и fake_device_1): проверяем смену камеры в звонке
    '--use-fake-device-for-media-stream=device-count=2',
    '--autoplay-policy=no-user-gesture-required',
    '--auto-select-desktop-capture-source=Entire screen',
    '--lang=ru-RU',
    '--no-sandbox',
    '--window-size=1366,820',
  ],
});

try {
  // 1. Создать встречу
  const ctxA = await browser.createBrowserContext();
  const home = await ctxA.newPage();
  await home.setViewport({ width: 1366, height: 820 });
  home.on('pageerror', (e) => log('[home pageerror]', e.message));
  await home.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await shot(home, '0-home');
  await clickByText(home, 'button', 'Создать встречу');
  await home.waitForFunction(() => /[a-z]{3}-[a-z]{4}-[a-z]{3}/.test(document.body.innerText), {
    timeout: 15000,
  });
  await shot(home, '0-home-created');
  const roomId = await home.evaluate(
    () => document.body.innerText.match(/\/([a-z]{3}-[a-z]{4}-[a-z]{3})/)?.[1],
  );
  log('room', roomId);
  await home.close();

  // 2. Двое входят из разных контекстов
  const a = await joinAs(ctxA, roomId, 'Арсений');
  const ctxB = await browser.createBrowserContext();
  const b = await joinAs(ctxB, roomId, 'Мария');
  await sleep(3000);
  await shot(a, 'a-3-two-participants');
  check('a header:', await header(a), (t) => t.includes('участников: 2'));
  // Звук входа: у Арсения один сигнал из двух нот за Марию. У Марии тишина: Арсений уже был
  // в комнате.
  check('a join sound notes:', await joinSoundNotes(a), 2);
  check('b join sound notes:', await joinSoundNotes(b), 0);

  // 3. Реакция
  await clickByText(b, 'button', 'Реакция');
  await sleep(300);
  await shot(b, 'b-4-palette');
  await clickByText(b, 'button[title="Отправить реакцию"]', '👏');
  await sleep(700);
  await shot(a, 'a-4-reaction-received');
  check(
    'a reaction received:',
    await a.evaluate(() => document.body.innerText.includes('👏')),
    true,
  );
  check(
    'b palette closed:',
    await b.evaluate(() => !document.querySelector('button[title="Отправить реакцию"]')),
    true,
  );

  // 4. Чат
  await clickByText(b, 'button', 'Чат');
  await b.waitForFunction(
    () => getComputedStyle(document.querySelector('.meet-chat')).display !== 'none',
    { timeout: 5000 },
  );
  await shot(b, 'b-5-chat-empty');
  await b.focus('input[placeholder="Сообщение…"]');
  await b.keyboard.type('Привет! Всем слышно?');
  await b.keyboard.press('Enter');
  await sleep(300);
  await b.keyboard.type('Я подключилась с телефона, камеру включу чуть позже.');
  await b.keyboard.press('Enter');
  await sleep(1200);
  await shot(a, 'a-5-unread-badge');
  check(
    'a unread badge:',
    await a.evaluate(() =>
      [...document.querySelectorAll('button')]
        .find((x) => x.textContent.trim().startsWith('Чат'))
        ?.getAttribute('data-lk-unread-msgs'),
    ),
    '2',
  );
  await clickByText(a, 'button', 'Чат');
  await sleep(500);
  await a.focus('input[placeholder="Сообщение…"]');
  await a.keyboard.type('Да, слышно отлично. Начнём через минуту.');
  await a.keyboard.press('Enter');
  await sleep(800);
  await shot(a, 'a-5-chat-open');
  check(
    'a chat text:',
    await a.evaluate(() => document.querySelector('.meet-chat')?.innerText?.slice(0, 300)),
    (t) => t.includes('Мария') && t.includes('Всем слышно?') && t.includes('Вы'),
  );
  await a.click('button[aria-label="Закрыть чат"]');
  await sleep(300);

  // 5. Демонстрация экрана
  await clickByText(a, 'button', 'Демонстрация');
  await sleep(4000);
  await shot(b, 'b-6-screenshare-focus');
  await shot(a, 'a-6-screenshare');
  check(
    'b focus layout present:',
    await b.evaluate(() => !!document.querySelector('.lk-focus-layout')),
    true,
  );

  // Страница записи: сигнал старта для egress, экран в фокусе, участники в ленте, без панелей
  const recorder = await openRecorder(ctxB, roomId);
  await recorder.page.waitForSelector('.lk-focus-layout', { timeout: 15000 });
  await sleep(3500);
  await shot(recorder.page, 'r-6-recorder-screenshare');
  check(
    'recorder start signal:',
    recorder.signals.filter((text) => /^(START|END)_RECORDING$/.test(text)),
    (list) => list.length === 1 && list[0] === 'START_RECORDING',
  );
  check(
    'recorder carousel names:',
    await recorderNames(recorder.page, '.lk-carousel .lk-participant-tile'),
    (names) => names.length === 2 && names.includes('Арсений') && names.includes('Мария'),
  );
  check(
    'recorder has no controls, chat or error:',
    await recorder.page.evaluate(
      () => !document.querySelector('.lk-control-bar, .meet-chat, header, div.error'),
    ),
    true,
  );

  // Страница записи открыта в том же контексте, что и Мария, и увела её вкладку в фон. Chrome
  // 156 фоновую вкладку замораживает: перетаскивание шло около минуты, а клик по камере падал
  // по таймауту протокола. Дальше действует Мария, её вкладку возвращаем вперёд.
  await b.bringToFront();

  // Ширина списка участников: ручку между списком и фокусом тянем вправо, затем стрелкой
  // влево с клавиатуры; выбор запоминается (components/CarouselResizer.tsx)
  const carouselWidth = () =>
    b.evaluate(() =>
      Math.round(document.querySelector('.lk-carousel').getBoundingClientRect().width),
    );
  const widthBefore = await carouselWidth();
  const handle = await b.$('.meet-resizer');
  if (!handle) throw new Error('carousel resizer not found');
  const box = await handle.boundingBox();
  const grip = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await b.mouse.move(grip.x, grip.y);
  await b.mouse.down();
  await b.mouse.move(grip.x + 200, grip.y, { steps: 10 });
  await b.mouse.up();
  await sleep(500);
  await shot(b, 'b-6-carousel-wider');
  const widthAfterDrag = await carouselWidth();
  check('b carousel width after drag:', widthAfterDrag, (w) => w >= widthBefore + 150);
  await handle.focus();
  await b.keyboard.press('ArrowLeft');
  await sleep(300);
  check('b carousel width after ArrowLeft:', await carouselWidth(), (w) => w < widthAfterDrag);
  check(
    'b carousel width saved:',
    await b.evaluate(() => localStorage.getItem('meet-carousel-width')),
    (v) => Number(v) > 1 / 6,
  );
  await clickByText(a, 'button', 'Остановить показ');
  await sleep(2000);
  check(
    'b focus layout after stop:',
    await b.evaluate(() => !!document.querySelector('.lk-focus-layout')),
    false,
  );
  check(
    'recorder grid names:',
    await recorderNames(recorder.page, '.lk-grid-layout .lk-participant-tile'),
    (names) => names.length === 2 && names.includes('Арсений') && names.includes('Мария'),
  );

  // 6. Камера выключена: в плитке силуэт участника (components/Avatar.tsx)
  await b.click('.lk-control-bar button[data-lk-source="camera"]');
  await sleep(1500);
  await shot(a, 'a-6-camera-off');
  check(
    'a avatars visible:',
    await a.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.lk-participant-tile[data-lk-video-muted="true"] .meet-avatar',
        ),
      ].map(
        (el) =>
          `${el.closest('.lk-participant-tile')?.querySelector('.lk-participant-name')?.textContent}:${Math.round(el.getBoundingClientRect().width)}px`,
      ),
    ),
    (list) => list.some((s) => s.startsWith('Мария:') && !s.endsWith(':0px')),
  );
  await shot(recorder.page, 'r-6-recorder-camera-off');
  check(
    'recorder avatar instead of camera:',
    await recorder.page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.lk-participant-tile[data-lk-video-muted="true"] .meet-avatar',
        ),
      ].map(
        (el) =>
          `${el.closest('.lk-participant-tile')?.querySelector('.lk-participant-name')?.textContent}:${Math.round(el.getBoundingClientRect().width)}px`,
      ),
    ),
    (list) => list.some((s) => s.startsWith('Мария:') && !s.endsWith(':0px')),
  );
  await b.click('.lk-control-bar button[data-lk-source="camera"]');
  await sleep(1000);

  // Устройства, выбранные в звонке, запоминаются (lib/devices.ts): после возврата на pre-join
  // выбраны те же микрофон, динамики и камера. Меню звука после выбора не закрывается,
  // меню камеры (prefab LiveKit) закрывается само.
  await b.click('.lk-control-bar button[aria-label="Настройки звука"]');
  await sleep(300);
  await clickByText(b, '.lk-control-bar .lk-device-menu li button', 'Fake Audio Input 2');
  await sleep(700);
  await clickByText(b, '.lk-control-bar .lk-device-menu li button', 'Fake Audio Output 1');
  await sleep(700);
  await shot(b, 'b-6-audio-devices');
  await b.keyboard.press('Escape');
  await sleep(300);
  await b.click('.lk-control-bar button[data-lk-source="camera"] ~ div button.lk-button-menu');
  await sleep(300);
  await clickByText(b, '.lk-control-bar .lk-device-menu li button', 'fake_device_1');
  await sleep(1500);
  // Сохранённые id сверяем с enumerateDevices по названию, а не с разметкой меню LiveKit
  check(
    'b in-call devices saved:',
    await b.evaluate(async () => {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const same = (saved, label) =>
        !!saved && saved === devices.find((d) => d.label === label)?.deviceId;
      const choices = JSON.parse(localStorage.getItem('lk-user-choices')) ?? {};
      return {
        mic: same(choices.audioDeviceId, 'Fake Audio Input 2'),
        speakers: same(localStorage.getItem('meet-audio-output'), 'Fake Audio Output 1'),
        camera: same(choices.videoDeviceId, 'fake_device_1'),
      };
    }),
    (v) => v.mic && v.speakers && v.camera,
  );
  // Страница записи уходит из комнаты: уход со страницы отключает её от LiveKit.
  await recorder.page.goto('about:blank');
  await recorder.page.close();
  await sleep(1500);

  // 7. Выход и возврат
  await clickByText(b, 'button', 'Выйти');
  await sleep(2500);
  await shot(b, 'b-7-left');
  check(
    'b ended h1:',
    await b.evaluate(() => document.querySelector('h1')?.innerText),
    'Вы вышли из встречи',
  );
  check('a header after leave:', await header(a), (t) => t.includes('участников: 1'));
  await clickByText(b, 'button', 'Вернуться во встречу');
  await b.waitForSelector('.lk-prejoin', { timeout: 10000 });
  await sleep(1000);
  await shot(b, 'b-8-rejoin-prejoin');
  check(
    'b prejoin status:',
    await b.evaluate(() => document.querySelector('header p')?.innerText),
    (t) => t.includes('сейчас в комнате: 1'),
  );
  // Списки устройств в разметке есть и при закрытом меню (components/PreJoin.tsx)
  const prejoinActive = (label) =>
    b.evaluate((label) => {
      const button = document.querySelector(`.lk-prejoin button[aria-label="${label}"]`);
      if (!button) throw new Error(`no device menu button "${label}" on prejoin`);
      return [
        ...button.closest('.lk-button-group-menu').querySelectorAll('li[data-lk-active="true"]'),
      ]
        .map((li) => li.textContent)
        .join(', ');
    }, label);
  check(
    'b prejoin audio from call:',
    await prejoinActive('Настройки звука'),
    'Fake Audio Input 2, Fake Audio Output 1',
  );
  check('b prejoin camera from call:', await prejoinActive('Выбрать камеру'), 'fake_device_1');

  // 8. Чужая ссылка
  const bad = await ctxB.newPage();
  await bad.goto(`${BASE}/not-a-room`, { waitUntil: 'networkidle0' });
  check(
    'bad link h1:',
    await bad.evaluate(() => document.querySelector('h1')?.innerText),
    'Такой встречи нет',
  );
  const deep = await ctxB.newPage();
  await deep.goto(`${BASE}/not/a-room`, { waitUntil: 'networkidle0' });
  check(
    'deep bad link h1:',
    await deep.evaluate(() => document.querySelector('h1')?.innerText),
    'Такой встречи нет',
  );

  const bare = await ctxB.newPage();
  await bare.goto(`${BASE}/recorder`, { waitUntil: 'networkidle0' });
  check(
    'recorder without params:',
    await bare.evaluate(() => document.querySelector('div.error')?.textContent),
    (t) => !!t && t.includes('нет token'),
  );

  fs.writeFileSync(path.join(SHOTS, 'room_id.txt'), roomId);
  log('DONE');
} finally {
  await browser.close();
}
