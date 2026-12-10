import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

// Токены визуального языка mymeet.ai (skill mymeet-design, extraction 2026-07-06).
// Радиусы только 4 (и 3 для элементов меньше 10px), шрифт Inter 400/500, фон белый.
//
// Тема по системной (prefers-color-scheme): цвета в Tailwind — CSS-переменные с каналами RGB,
// значения для светлой и тёмной темы ниже, плагин кладёт их в :root. Поэтому классы вроде
// bg-canvas и theme() в app/globals.css переключаются сами, а модификатор прозрачности
// (bg-ink/70) продолжает работать.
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

// Тёмная тема: те же роли. Поверхности — сине-серые в тон ink, синий действий светлее,
// чтобы ссылки и «Вы» в чате читались на тёмном фоне. Статусы те же.
const dark: Palette = {
  ink: {
    DEFAULT: '#ECEEF2',
    muted: '#8C94AB',
    slate: '#A9AFBD',
    disabled: '#565C69',
  },
  canvas: {
    DEFAULT: '#16191F',
    card: '#1C2027',
    footer: '#1F232B',
    muted: '#262B34',
  },
  line: {
    DEFAULT: '#2B303A',
    strong: '#383E4A',
  },
  action: {
    DEFAULT: '#2F5BEA',
    hover: '#4169EE',
    pressed: '#2850D2',
    disabled: '#2C3C6E',
  },
  status: light.status,
  tint: {
    blue: '#1E2A4A',
    blueLight: '#1A2133',
    red: '#3A1F22',
    redLine: '#5C2B2F',
    redHover: '#472529',
  },
};

// Тень поповеров (меню реакций, «Новые сообщения», меню устройств LiveKit)
const shadow = {
  light: '0 8px 24px rgba(33, 40, 51, 0.12)',
  dark: '0 8px 24px rgba(0, 0, 0, 0.5)',
};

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
      colors: {
        ink: tokens('ink'),
        canvas: tokens('canvas'),
        line: tokens('line'),
        action: tokens('action'),
        ...tokens('status'),
        tint: tokens('tint'),
      },
      boxShadow: {
        popover: 'var(--meet-shadow)',
      },
      keyframes: {
        'float-up': {
          '0%': { transform: 'translateY(0) scale(0.9)', opacity: '0' },
          '10%': { opacity: '1' },
          '100%': { transform: 'translateY(-260px) scale(1.25)', opacity: '0' },
        },
      },
      animation: {
        'float-up': 'float-up 2.8s ease-out forwards',
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root': { 'color-scheme': 'light', ...variables(light, shadow.light) },
        '@media (prefers-color-scheme: dark)': {
          ':root': { 'color-scheme': 'dark', ...variables(dark, shadow.dark) },
        },
      });
    }),
  ],
};

export default config;
