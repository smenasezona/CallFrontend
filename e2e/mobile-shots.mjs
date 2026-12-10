// Скриншоты на телефонной ширине: pre-join, комната, чат, реакции.
// OUT=<папка> CHROME=<путь к Chrome> node e2e/mobile-shots.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE ?? 'http://localhost:3001';
const OUT = process.env.OUT ?? path.join(process.cwd(), 'e2e', 'shots', 'mobile');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--no-sandbox'],
});
const click = async (page, sel, text) => {
  const h = await page.evaluateHandle(
    (s, t) =>
      [...document.querySelectorAll(s)].find((e) => e.textContent?.trim().includes(t)) ?? null,
    sel,
    text,
  );
  const el = h.asElement();
  if (!el) throw new Error(`no ${sel} ${text}`);
  await el.click();
};

const r = await fetch(`${BASE}/api/rooms`, { method: 'POST' }).then((x) => x.json());
const ctx = await browser.createBrowserContext();
const page = await ctx.newPage();
await page.setViewport({
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
await page.goto(`${BASE}/${r.room_id}`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.lk-prejoin input', { timeout: 20000 });
await sleep(1200);
await page.screenshot({ path: path.join(OUT, 'm-1-prejoin.png') });
await page.type('.lk-prejoin input[type="text"], .lk-prejoin input#username', 'Мария');
await click(page, 'button', 'Присоединиться');
await page.waitForSelector('.lk-control-bar', { timeout: 30000 });
await sleep(3000);
await page.screenshot({ path: path.join(OUT, 'm-2-room.png') });
await click(page, 'button', 'Чат');
await sleep(600);
await page.focus('input[placeholder="Сообщение…"]');
await page.keyboard.type('Проверка с телефона');
await page.keyboard.press('Enter');
await sleep(600);
await page.screenshot({ path: path.join(OUT, 'm-3-chat.png') });
await page.click('button[aria-label="Закрыть чат"]');
await sleep(300);
await click(page, 'button', 'Реакция');
await sleep(300);
await page.screenshot({ path: path.join(OUT, 'm-4-reactions.png') });
console.log(
  'control bar overflow:',
  await page.evaluate(() => {
    const b = document.querySelector('.lk-control-bar');
    return b.scrollWidth > b.clientWidth;
  }),
);
await browser.close();
console.log('shots in', OUT);
