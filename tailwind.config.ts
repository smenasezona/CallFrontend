import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

// Токены визуального языка mymeet.ai (skill mymeet-design, extraction 2026-07-06).
// Радиусы только 4 (и 3 для элементов меньше 10px), шрифт Inter 400/500, фон белый.
//
// Тема только светлая, как у mymeet.ai. Цвета в Tailwind — CSS-переменные с каналами RGB,
// плагин кладёт их в :root, поэтому модификатор прозрачности (bg-ink/70) работает.
type Palette = Record<string, Record<string, string>>;

const light: Palette = {
  ink: {
    DEFAULT: '#212833',
    muted: '#818AA3',
    slate: '#585E6C',
    disabled: '#C7C8CA',
  },
  canvas: {
    DEFAULT: '#FFFFFF',
    card: '#FAFAFA',
    footer: '#F7F7F8',
    muted: '#F2F2F2',
  },
  line: {
    DEFAULT: '#EFEFEF',
    strong: '#DDDEDF',
  },
  // Фирменный лайм mymeet.ai: главное действие экрана (создать встречу, войти). Текст на нём тёмный.
  brand: {
    DEFAULT: '#B1EC52',
    hover: '#A3DE44',
    pressed: '#96D03A',
  },
  action: {
    DEFAULT: '#0138C7',
    hover: '#0032B1',
    pressed: '#002C9C',
    disabled: '#809BE3',
  },
  status: {
    danger: '#CC3333',
    success: '#0D9655',
    // Говорящий: заливка иконки микрофона и обводка плитки. Светлее success, заметна на тёмной подписи плитки.
    speaking: '#4ADE80',
    // Отличная связь в индикаторе качества: ярче success, заметна на тёмной подписи плитки.
    connection: '#20CF7C',
  },
  tint: {
    blue: '#E4ECFA',
    blueLight: '#F6F8FE',
    // Выключенные микрофон и камера: красная заливка, рамка и hover (app/globals.css)
    red: '#FBEAEA',
    redLine: '#F2C2C2',
    redHover: '#F7DCDC',
  },
};

// Тень поповеров (меню реакций, «Новые сообщения», меню устройств LiveKit)
const popoverShadow = '0 8px 24px rgba(33, 40, 51, 0.12)';

const cssVar = (group: string, name: string) =>
  `--meet-${group}${name === 'DEFAULT' ? '' : `-${name}`}`;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

function variables(palette: Palette, popover: string) {
  const vars: Record<string, string> = { '--meet-shadow': popover };
  for (const [group, colors] of Object.entries(palette)) {
    for (const [name, hex] of Object.entries(colors)) {
      vars[cssVar(group, name)] = channels(hex);
    }
  }
  return vars;
}

function tokens(group: string) {
  return Object.fromEntries(
    Object.keys(light[group]).map((name) => [
      name,
      `rgb(var(${cssVar(group, name)}) / <alpha-value>)`,
    ]),
  );
}

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    borderRadius: {
      none: '0',
      sm: '3px',
      DEFAULT: '4px',
    },
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
      },
      // Шкала заголовков сайта mymeet.ai: Inter Display получается из оптического размера
      // (opsz) Inter Variable, он включается сам на крупном кегле.
      fontSize: {
        hero: ['80px', { lineHeight: '1', letterSpacing: '-0.04em', fontWeight: '500' }],
        'hero-sm': ['48px', { lineHeight: '1', letterSpacing: '-0.04em', fontWeight: '500' }],
        h2: ['40px', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '500' }],
        'h2-sm': ['32px', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '500' }],
        h3: ['20px', { lineHeight: '24px', letterSpacing: '-0.02em', fontWeight: '500' }],
      },
      colors: {
        ink: tokens('ink'),
        canvas: tokens('canvas'),
        line: tokens('line'),
        brand: tokens('brand'),
        action: tokens('action'),
        ...tokens('status'),
        tint: tokens('tint'),
      },
      boxShadow: {
        popover: 'var(--meet-shadow)',
      },
      keyframes: {
        // Маскот (components/MascotFigure.tsx): сдвиги в единицах его рисунка 100×100
        'mascot-float': {
          '0%': { transform: 'translateY(0) scale(0.6)', opacity: '0' },
          '15%': { transform: 'translateY(-4px) scale(1)', opacity: '1' },
          '100%': { transform: 'translateY(-30px) scale(1)', opacity: '0' },
        },
        'mascot-zzz': {
          '0%': { transform: 'translate(0, 0)', opacity: '0' },
          '20%': { opacity: '1' },
          '100%': { transform: 'translate(10px, -24px)', opacity: '0' },
        },
        'mascot-steam': {
          '0%': { transform: 'translateY(0)', opacity: '0' },
          '30%': { opacity: '0.9' },
          '100%': { transform: 'translateY(-6px)', opacity: '0' },
        },
        'mascot-pop': {
          '0%': { transform: 'scale(0)' },
          '60%': { transform: 'scale(1.25)' },
          '100%': { transform: 'scale(1)' },
        },
        'mascot-confetti': {
          '0%': { transform: 'translate(0, 0) rotate(0deg)', opacity: '1' },
          '55%': { transform: 'translate(var(--dx), var(--dy)) rotate(var(--turn))', opacity: '1' },
          '100%': {
            transform: 'translate(var(--dx), calc(var(--dy) + 36px)) rotate(var(--turn))',
            opacity: '0',
          },
        },
        'float-up': {
          '0%': { transform: 'translateY(0) scale(0.9)', opacity: '0' },
          '10%': { opacity: '1' },
          '100%': { transform: 'translateY(-260px) scale(1.25)', opacity: '0' },
        },
      },
      animation: {
        'float-up': 'float-up 2.8s ease-out forwards',
        'mascot-float': 'mascot-float 1.1s ease-out forwards',
        'mascot-rise': 'mascot-float 1.6s ease-out forwards',
        'mascot-zzz': 'mascot-zzz 2.7s ease-out infinite',
        'mascot-steam': 'mascot-steam 1.6s ease-out infinite',
        'mascot-pop': 'mascot-pop 0.35s ease-out',
        'mascot-confetti': 'mascot-confetti 1.4s cubic-bezier(0.2, 0.7, 0.4, 1) forwards',
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root': { 'color-scheme': 'light', ...variables(light, popoverShadow) },
      });
    }),
  ],
};

export default config;
