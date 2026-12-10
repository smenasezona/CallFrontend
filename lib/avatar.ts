// Seed аватара: случайный, создаётся в браузере один раз и запоминается, поэтому
// аватар виден ещё на экране входа и остаётся тем же от звонка к звонку.
// Сервер кладёт его в атрибут участника LiveKit, по нему аватар рисуют остальные.
//
// Цвет аватара в комнате уникален: сервер при входе выдаёт первый свободный цвет,
// начиная с «любимого» цвета seed, и кладёт его номер в атрибут color.
const AVATAR_KEY = 'mymeet_call_avatar';
const PATTERN = /^[0-9a-f]{12}$/;

export const AVATAR_ATTRIBUTE = 'avatar';
export const COLOR_ATTRIBUTE = 'color';

// Пары [светлый, насыщенный]: два тона одного оттенка, чтобы силуэт читался (см. avatarColors).
// Цветов столько же, сколько мест в комнате (ROOM_MAX_PARTICIPANTS = 100): если лимит
// поднимут выше, лишним участникам цвета начнут повторяться. Первые 15 подобраны руками,
// остальные печатает scripts/avatar-palette.mjs, там же написано, как они считаются и в каком порядке.
export const PALETTE: ReadonlyArray<readonly [string, string]> = [
  ['#dbe4fb', '#0138c7'],
  ['#d9f0e3', '#1f7a4a'],
  ['#fbe3d4', '#b5541c'],
  ['#ece0f8', '#6a35a8'],
  ['#fadbe6', '#b0305f'],
  ['#d6eff2', '#1b6f7a'],
  ['#f6ecc9', '#8a6a0f'],
  ['#e3e6ea', '#4a5262'],
  ['#e6f2d3', '#4d7a12'],
  ['#efe2d8', '#7a4b2a'],
  ['#f9d7d7', '#ad2929'],
  ['#f0e1ea', '#794969'],
  ['#d8ebf8', '#1d6ca5'],
  ['#e0def7', '#3e36a1'],
  ['#f7def6', '#993394'],
  // Дальше посчитано скриптом
  ['#fadbe3', '#9c0451'],
  ['#dbf0e0', '#107d42'],
  ['#e6e0ef', '#533a6e'],
  ['#f5eecc', '#7d6b00'],
  ['#e0e7ee', '#405d7b'],
  ['#fbdcda', '#a20224'],
  ['#d6f1e8', '#007b64'],
  ['#ebdeeb', '#603561'],
  ['#e9f2d0', '#657500'],
  ['#e3e6ef', '#4e597d'],
  ['#faded3', '#8f3400'],
  ['#d4f0f0', '#007879'],
  ['#efdde6', '#6a3151'],
  ['#def5d8', '#2e8013'],
  ['#e6e5ee', '#5b557a'],
  ['#f6e0cd', '#7c4600'],
  ['#d4eff6', '#00768b'],
  ['#f1dde0', '#6f303e'],
  ['#d4f7e3', '#008055'],
  ['#e9e4ec', '#675173'],
  ['#efe3cb', '#6d5000'],
  ['#d8edfc', '#0071a2'],
  ['#f1deda', '#70322a'],
  ['#cdf7ef', '#007d70'],
  ['#ece3e9', '#704e68'],
  ['#e7e6cc', '#5d5800'],
  ['#deebfe', '#3668b2'],
  ['#f0dfd6', '#6d3713'],
  ['#cbf6fa', '#007b83'],
  ['#ede3e6', '#764d5c'],
  ['#dee9d1', '#446000'],
  ['#e5e8fe', '#5b5eb2'],
  ['#ece1d3', '#643f00'],
  ['#d4f3ff', '#007797'],
  ['#eee3e3', '#794d4f'],
  ['#d6ebd8', '#006827'],
  ['#ece5fb', '#7654a7'],
  ['#e8e3d3', '#574600'],
  ['#deefff', '#0071b4'],
  ['#eee4e0', '#784f42'],
  ['#cfede1', '#00654d'],
  ['#f3e3f6', '#8b4c95'],
  ['#e2e5d5', '#474d00'],
  ['#e5edff', '#4263c7'],
  ['#ede4de', '#745338'],
  ['#cbedea', '#00635f'],
  ['#f9e2ef', '#9a467c'],
  ['#dde7d8', '#31521d'],
  ['#ebeaff', '#6a57c1'],
  ['#eae5dd', '#6c5732'],
  ['#cbebf2', '#00606e'],
  ['#fce2e7', '#a44360'],
  ['#d8e8dd', '#0c5633'],
  ['#f4e7ff', '#874bb0'],
  ['#e8e7de', '#625c33'],
  ['#cfe9f9', '#005d80'],
  ['#fde2df', '#a74540'],
  ['#d4e8e3', '#005448'],
  ['#ffe3fb', '#9d4296'],
  ['#e4e8df', '#54603a'],
  ['#d5e6fc', '#0054a2'],
  ['#fce4d9', '#a34c1a'],
  ['#d3e8e8', '#005256'],
  ['#ffe5ef', '#ac3a76'],
  ['#e2e8e1', '#466445'],
  ['#dde3fd', '#3e41b6'],
  ['#f8e6d5', '#935a00'],
  ['#d4e7ed', '#005063'],
  ['#ffe6e8', '#b53851'],
  ['#dfe9e4', '#386652'],
  ['#e6e0fa', '#6233ab'],
  ['#f2e9d3', '#826500'],
  ['#d7e5f1', '#084c73'],
  ['#ffe7e1', '#b53e24'],
  ['#dee9e7', '#2e6660'],
  ['#efdef4', '#7c2594'],
  ['#eaecd5', '#6d6e00'],
  ['#dbe3f2', '#2d4678'],
  ['#ffe8d9', '#a35300'],
  ['#dee9ea', '#2c646c'],
  ['#f5dcec', '#8f1776'],
  ['#e2eed9', '#4d7719'],
  ['#e1e1f2', '#424076'],
  ['#ffeacc', '#906100'],
  ['#dee8ed', '#346176'],
];

// CSS-переменные цвета для .meet-avatar и превью в app/globals.css: какой тон станет фоном,
// а какой силуэтом, решает тема (в тёмной пара меняется местами).
export function avatarColors(color: number): Record<string, string> {
  const [light, deep] = PALETTE[color];
  return { '--meet-avatar-light': light, '--meet-avatar-deep': deep };
}

export function isColor(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < PALETTE.length
  );
}

function hashColor(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % PALETTE.length;
}

// Первый свободный цвет, начиная с цвета seed. Все заняты: повторяем цвет seed.
export function pickColor(seed: string, taken: readonly number[]): number {
  const start = hashColor(seed);
  for (let i = 0; i < PALETTE.length; i++) {
    const color = (start + i) % PALETTE.length;
    if (!taken.includes(color)) {
      return color;
    }
  }
  return start;
}

// Цвет участника по его атрибутам LiveKit. Без атрибута color (вошёл до уникальных
// цветов) цвет считается по хешу seed или identity, как раньше.
export function colorOf(
  attributes: Readonly<Record<string, string>> | undefined,
  identity: string,
): number {
  const color = attributes?.[COLOR_ATTRIBUTE];
  if (color && /^\d+$/.test(color) && isColor(Number(color))) {
    return Number(color);
  }
  return hashColor(attributes?.[AVATAR_ATTRIBUTE] || identity);
}

export function isAvatarSeed(value: unknown): value is string {
  return typeof value === 'string' && PATTERN.test(value);
}

let seed: string | null = null;

export function getAvatarSeed(): string {
  if (seed) {
    return seed;
  }
  try {
    const saved = window.localStorage.getItem(AVATAR_KEY);
    if (isAvatarSeed(saved)) {
      seed = saved;
      return seed;
    }
  } catch {
    // приватный режим: seed живёт до перезагрузки страницы
  }
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  seed = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    window.localStorage.setItem(AVATAR_KEY, seed);
  } catch {
    // см. выше
  }
  return seed;
}
