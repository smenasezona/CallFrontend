// Картинка превью ссылки (Open Graph, 1200×630) для Telegram, WhatsApp, Slack и т. п.
// Рисуется один раз в Chrome из HTML ниже и коммитится как public/og-image.png:
// next/og (satori) не читает woff2, а другого файла Inter с кириллицей в зависимостях нет.
// CHROME=<путь к Chrome> node scripts/og-image.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = path.join(process.cwd(), 'public', 'og-image.png');

const font = (file) =>
  `url(data:font/woff2;base64,${fs
    .readFileSync(path.join('node_modules/@fontsource-variable/inter/files', file))
    .toString('base64')}) format('woff2')`;
const logo = fs.readFileSync('public/logo.svg', 'utf8');
// Силуэт из components/Avatar.tsx (Heroicons Solid UserIcon), цвета из lib/avatar.ts
const userIcon =
  'M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z';
const tiles = [
  ['#dbe4fb', '#0138c7'],
  ['#d9f0e3', '#1f7a4a'],
  ['#fbe3d4', '#b5541c'],
  ['#ece0f8', '#6a35a8'],
]
  .map(
    ([light, deep]) => `
      <div class="tile"><div class="avatar" style="background:${light};color:${deep}">
        <svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="${userIcon}"/></svg>
      </div></div>`,
  )
  .join('');

const html = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><style>
  @font-face { font-family: Inter; font-weight: 100 900; src: ${font('inter-latin-wght-normal.woff2')}; unicode-range: U+0000-00FF, U+2000-206F; }
  @font-face { font-family: Inter; font-weight: 100 900; src: ${font('inter-cyrillic-wght-normal.woff2')}; unicode-range: U+0400-045F, U+0490-0491; }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; background: #fff; color: #212833; font-family: Inter, sans-serif; }
  .page { display: flex; height: 100%; padding: 72px; gap: 64px; }
  .text { flex: 1; display: flex; flex-direction: column; }
  .logo svg { width: 274px; height: 68px; }
  h1 { margin-top: auto; font-size: 64px; font-weight: 500; line-height: 1.15; letter-spacing: -0.02em; }
  p { margin-top: 24px; font-size: 30px; line-height: 1.35; color: #585E6C; }
  .link { margin-top: auto; font-size: 28px; font-weight: 500; color: #0138C7; }
  .grid { width: 440px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-content: center; }
  .tile { aspect-ratio: 1; border-radius: 4px; background: #F7F7F8; display: flex; align-items: center; justify-content: center; }
  .avatar { width: 128px; height: 128px; border-radius: 4px; display: flex; align-items: center; justify-content: center; }
  .avatar svg { width: 62%; height: 62%; }
</style></head><body><div class="page">
  <div class="text">
    <div class="logo">${logo}</div>
    <h1>Приглашение<br>на встречу</h1>
    <p>Видеосвязь по ссылке:<br>без установки и без аккаунта</p>
    <div class="link">call.mymeet.ai</div>
  </div>
  <div class="grid">${tiles}</div>
</div></body></html>`;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: OUT });
await browser.close();
console.log(`written ${OUT}`);
