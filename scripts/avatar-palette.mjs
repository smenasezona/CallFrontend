// Пары цветов аватаров для lib/avatar.ts сверх 15 подобранных руками: печатает строки PALETTE,
// которые вставлены туда после пометки «дальше посчитано скриптом». Запуск: node scripts/avatar-palette.mjs
//
// Как считается: 17 оттенков по кругу OKLCH × 5 тонов (насыщенный, средний, тёмный приглушённый,
// яркий, сероватый). У каждого тона свой сдвиг по кругу, так что все 85 оттенков разные.
// Светлота и насыщенность взяты по ручным парам: светлый тон L≈0.92, насыщенный L≈0.40–0.53,
// насыщенность режется до границы sRGB (у жёлтого при такой светлоте выходит охра, как и в ручных).
// Порядок строк: соседние номера далеко друг от друга на круге (шаг 7 из 17 оттенков) и в разных
// тонах, потому что pickColor в lib/avatar.ts раздаёт цвета по номерам подряд.
// Контраст пары не ниже 4:1, как у ручных пар, иначе скрипт падает.
const HUES = 17;
// [L насыщенного, C насыщенного, L светлого, C светлого]
const TONES = [
  [0.45, 0.18, 0.92, 0.035],
  [0.52, 0.13, 0.935, 0.03],
  [0.4, 0.09, 0.915, 0.022],
  [0.53, 0.16, 0.945, 0.045],
  [0.47, 0.06, 0.925, 0.012],
];
const MIN_CONTRAST = 4;

// OKLCH → линейный sRGB (Björn Ottosson, https://bottosson.github.io/posts/oklab/)
function toLinear(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (rgb) => rgb.every((c) => c >= -1e-6 && c <= 1 + 1e-6);

// Самый насыщенный цвет не ярче C, который ещё помещается в sRGB
function fit(L, C, h) {
  if (inGamut(toLinear(L, C, h))) {
    return toLinear(L, C, h);
  }
  let lo = 0;
  let hi = C;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(toLinear(L, mid, h))) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return toLinear(L, lo, h);
}

const channel = (c) => {
  const v = Math.min(1, Math.max(0, c));
  const srgb = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(srgb * 255)
    .toString(16)
    .padStart(2, '0');
};
const toHex = (rgb) => `#${rgb.map(channel).join('')}`;

const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const contrast = (x, y) =>
  (Math.max(luminance(x), luminance(y)) + 0.05) / (Math.min(luminance(x), luminance(y)) + 0.05);

const rows = [];
for (let i = 0; i < HUES * TONES.length; i++) {
  const tone = i % TONES.length;
  const [deepL, deepC, lightL, lightC] = TONES[tone];
  const hue = (((i % HUES) * 7) % HUES) * (360 / HUES) + (tone * 360) / HUES / TONES.length;
  const deep = fit(deepL, deepC, hue);
  const light = fit(lightL, lightC, hue);
  const ratio = contrast(light, deep);
  if (ratio < MIN_CONTRAST) {
    throw new Error(
      `пара ${i} (тон ${tone}, оттенок ${hue.toFixed(1)}): контраст ${ratio.toFixed(2)}`,
    );
  }
  rows.push(`  ['${toHex(light)}', '${toHex(deep)}'],`);
}
console.log(rows.join('\n'));
