'use client';

import {
  BookOpenIcon,
  CakeIcon,
  EyeSlashIcon,
  GlobeAltIcon,
  MoonIcon,
  MusicalNoteIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/solid';
import { usePathname } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type SVGProps,
} from 'react';
import { useTranslations, type Dictionary } from '../lib/i18n';
import {
  BALL_MIN_WIDTH,
  dragTo,
  drop,
  grab,
  hold,
  initialState,
  kickBall,
  leave,
  pet,
  poke,
  react,
  release,
  rig,
  rub,
  startActivity,
  step,
  type Area,
  type Ctx,
  type Eyes,
  type MascotState,
  type MenuActivity,
  type Mode,
  type Mouth,
  type Prop,
  type Rig,
  type Rub,
} from '../lib/mascot';
import { onMascot, type MascotEvent } from '../lib/mascot-events';
import { useMediaQuery } from '../lib/use-media-query';
import {
  applyRig,
  CONFETTI,
  FEET,
  MascotBall,
  MascotEffects,
  MascotFigure,
  useFigureRefs,
  type Fx,
} from './MascotFigure';

// Маскот mymeet.ai: синий «клевер», который живёт внизу экрана. На экране звонка он стоит на
// панели управления, на остальных экранах — на нижнем краю окна. Сам гуляет, читает (на звонке
// конспектирует, особенно когда идёт запись), пьёт кофе, танцует, играет в мяч, засыпает.
// Клик — прыжок и сердечко, много кликов подряд — обидится и убежит; можно перетащить и бросить,
// погладить курсором, пнуть мяч; меню по правой кнопке (на телефоне — долгое нажатие, на
// клавиатуре — клавиша меню или Shift+F10) — занятие на выбор или «Спрятать»: убежит за правый край, выглядывающая макушка зовёт
// обратно. Отвечает на события приложения (lib/mascot-events.ts). Маскот у каждого свой: другие участники его не видят. На странице записи
// его нет (попал бы в файл), в автотестах тоже (navigator.webdriver): он мог бы перехватить клик.

const HIDDEN_KEY = 'meet-mascot-hidden';
const DRAG_THRESHOLD_PX = 4;
const BUBBLE_MS = 2400;
const MEASURE_EVERY_MS = 500;
/** Спрятанный маскот выглядывает из-за края: видна верхняя половина. */
const PEEK_SINK = 0.5;
const POKE_PHRASE_CHANCE = 0.4;
const ACTIVITY_PHRASE_CHANCE = 0.3;
/** Как быстро поза догоняет нужную, 1/с: смены занятий без рывков. */
const RIG_RATE = 16;
const LOOK_RATE = 9;
/** На таком расстоянии от курсора глаза смотрят на него до упора. */
const LOOK_RANGE_PX = 220;
const THROW_PHRASE_SPEED = 700;
const VELOCITY_WINDOW_MS = 80;
const HEART_EVERY_MS = 350;
const NOTE_EVERY_MS = 450;
/** У края экрана пузырь и меню прижимаются к краю, а не к середине маскота. */
const EDGE_PX = 96;
/** На сенсорном экране правой кнопки нет: меню открывает долгое нажатие. */
const LONG_PRESS_MS = 500;

type Phrase = keyof Dictionary['Mascot'];
type Align = 'left' | 'center' | 'right';

const POKE_PHRASES: Phrase[] = ['poke1', 'poke2', 'poke3', 'poke4'];
const ACTIVITY_PHRASES: Partial<Record<Mode, Phrase>> = {
  read: 'actRead',
  notes: 'actNotes',
  coffee: 'actCoffee',
  dance: 'actDance',
  look: 'actLook',
};
const EVENT_PHRASES: Partial<Record<MascotEvent['type'], Phrase>> = {
  join: 'join',
  leave: 'leave',
  copied: 'copied',
  created: 'created',
  ended: 'ended',
  lost: 'lost',
  error: 'error',
};
const MENU_PHRASES: Record<MenuActivity, Phrase> = {
  ball: 'actBall',
  dance: 'actDance',
  coffee: 'actCoffee',
  read: 'actRead',
  notes: 'actNotes',
  sleep: 'actSleep',
};

interface MenuItem {
  id: MenuActivity | 'hide';
  label: Phrase;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

function menuItems(call: boolean, calm: boolean, wide: boolean): MenuItem[] {
  const items: MenuItem[] = [];
  if (!calm && wide) {
    items.push({ id: 'ball', label: 'menuBall', Icon: GlobeAltIcon });
  }
  if (!calm) {
    items.push({ id: 'dance', label: 'menuDance', Icon: MusicalNoteIcon });
  }
  items.push(
    { id: 'coffee', label: 'menuCoffee', Icon: CakeIcon },
    call
      ? { id: 'notes', label: 'menuNotes', Icon: PencilSquareIcon }
      : { id: 'read', label: 'menuRead', Icon: BookOpenIcon },
    { id: 'sleep', label: 'menuSleep', Icon: MoonIcon },
    { id: 'hide', label: 'hide', Icon: EyeSlashIcon },
  );
  return items;
}

interface Ground {
  left: number;
  width: number;
  /** y земли в координатах окна: на неё встают ноги. */
  y: number;
  size: number;
  call: boolean;
  hour: number;
}

function measure(): Ground {
  const size = window.innerWidth < 640 ? 60 : 76;
  const hour = new Date().getHours();
  const bar = document.querySelector('.lk-control-bar');
  const rect = bar?.getBoundingClientRect();
  if (rect && rect.width > 0) {
    return { left: rect.left + 8, width: rect.width - 16, y: rect.top, size, call: true, hour };
  }
  return {
    left: 16,
    width: window.innerWidth - 32,
    y: window.innerHeight,
    size,
    call: false,
    hour,
  };
}

function areaOf(g: Ground): Area {
  return { width: g.width, size: g.size, ball: Math.round(g.size * 0.26) };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function mix(from: number, to: number, k: number): number {
  return from + (to - from) * k;
}

const SMOOTH: (keyof Rig)[] = ['lift', 'sx', 'sy', 'tilt', 'armL', 'armR', 'legL', 'legR', 'sit'];

interface View {
  mode: Mode;
  facing: 1 | -1;
  eyes: Eyes;
  mouth: Mouth;
  blush: boolean;
  prop: Prop;
  lines: number;
  mark: '?' | '!' | null;
  ball: boolean;
  size: number;
  align: Align;
  rec: boolean;
  wide: boolean;
  call: boolean;
}

interface Press {
  sx: number;
  sy: number;
  ox: number;
  oy: number;
  dragging: boolean;
  samples: { t: number; x: number; y: number }[];
  longPress?: number;
}

/** Скорость руки по последним точкам: x вправо, y вверх, в пикселях в секунду. */
function velocity(samples: Press['samples']): [number, number] {
  const last = samples[samples.length - 1];
  const first = samples.find((p) => last.t - p.t <= VELOCITY_WINDOW_MS) ?? last;
  const dt = last.t - first.t;
  if (dt <= 0) {
    return [0, 0];
  }
  return [((last.x - first.x) / dt) * 1000, (-(last.y - first.y) / dt) * 1000];
}

export default function Mascot() {
  const pathname = usePathname();
  // Решаем на клиенте: на сервере navigator нет, а разметка при гидратации должна совпасть.
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    setEnabled(!navigator.webdriver);
  }, []);
  if (!enabled || pathname.startsWith('/recorder')) {
    return null;
  }
  return <Pet />;
}

function Pet() {
  const t = useTranslations('Mascot');
  const calm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const calmRef = useRef(calm);
  calmRef.current = calm;
  const gradientId = `mascot-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLButtonElement>(null);
  const ballSpinRef = useRef<SVGGElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const figure = useFigureRefs();
  const groundRef = useRef<Ground>(measure());
  const stateRef = useRef<MascotState | null>(null);
  const rigRef = useRef<Rig | null>(null);
  const lookRef = useRef<[number, number]>([0, 0]);
  const recordingRef = useRef(false);
  const rubRef = useRef<Rub | null>(null);
  const pressRef = useRef<Press | null>(null);
  const timers = useRef(new Set<number>());
  const bubbleTimer = useRef<number | undefined>(undefined);
  const fxId = useRef(0);

  const [view, setView] = useState<View | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [fx, setFx] = useState<Fx[]>([]);
  const [menu, setMenu] = useState(false);

  const area = useCallback(() => areaOf(groundRef.current), []);
  const ctx = useCallback((): Ctx => {
    const g = groundRef.current;
    return {
      calm: calmRef.current,
      call: g.call,
      recording: recordingRef.current && g.call,
      hour: g.hour,
    };
  }, []);

  const say = useCallback(
    (phrase: Phrase) => {
      setBubble(t(phrase));
      window.clearTimeout(bubbleTimer.current);
      bubbleTimer.current = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    },
    [t],
  );

  const spawn = useCallback((items: Omit<Fx, 'id'>[], ms: number) => {
    const made = items.map((item) => ({ ...item, id: (fxId.current += 1) }));
    const ids = new Set(made.map((f) => f.id));
    setFx((list) => [...list, ...made]);
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setFx((list) => list.filter((f) => !ids.has(f.id)));
    }, ms);
    timers.current.add(timer);
  }, []);

  const hearts = useCallback(
    (count = 1) =>
      spawn(
        Array.from({ length: count }, () => ({
          kind: 'heart' as const,
          x: 50 + (Math.random() - 0.5) * 36,
          y: 12,
        })),
        1100,
      ),
    [spawn],
  );

  const note = useCallback(
    () =>
      spawn(
        [
          {
            kind: 'note',
            x: 50 + (Math.random() < 0.5 ? -1 : 1) * (22 + Math.random() * 12),
            y: 22,
            text: Math.random() < 0.5 ? '♪' : '♫',
          },
        ],
        1100,
      ),
    [spawn],
  );

  const confetti = useCallback(
    () =>
      spawn(
        Array.from({ length: 18 }, (_, i) => ({
          kind: 'confetti' as const,
          x: 50,
          y: 30,
          dx: (Math.random() - 0.5) * 140,
          dy: -30 - Math.random() * 60,
          turn: (Math.random() - 0.5) * 720,
          color: CONFETTI[i % CONFETTI.length],
        })),
        1400,
      ),
    [spawn],
  );

  // Цикл анимации: позиция и поза пишутся в DOM напрямую, React перерисовывает маскота, только
  // когда меняется что-то дискретное (выражение лица, предмет в руках, знак над головой).
  useEffect(() => {
    const rng = Math.random;
    if (!stateRef.current) {
      const now = performance.now();
      const start = initialState(now, area(), rng);
      if (localStorage.getItem(HIDDEN_KEY) === '1') {
        stateRef.current = { ...start, mode: 'hidden', x: area().width + 8 };
      } else {
        stateRef.current = start;
        say('hello');
      }
    }

    let raf = 0;
    let last = performance.now();
    let lastMeasure = last;
    let lastHeart = 0;
    let lastNote = 0;
    let key = '';

    const frame = (now: number) => {
      const sec = Math.min(now - last, 100) / 1000;
      if (now - lastMeasure > MEASURE_EVERY_MS) {
        groundRef.current = measure();
        lastMeasure = now;
      }
      const g = groundRef.current;
      const a = areaOf(g);
      const prev = stateRef.current!;
      const s = step(prev, now - last, now, a, rng, ctx());
      last = now;
      stateRef.current = s;

      if (prev.mode === 'air' && s.mode === 'dizzy') {
        say('dizzy');
      } else if (prev.mode === 'air' && s.mode !== 'air') {
        say('landed');
      } else if (s.mode !== prev.mode && rng() < ACTIVITY_PHRASE_CHANCE) {
        const phrase = !prev.ball && s.ball ? 'actBall' : ACTIVITY_PHRASES[s.mode];
        if (phrase) {
          say(phrase);
        }
      }
      if (s.mode === 'pet' && now - lastHeart > HEART_EVERY_MS) {
        lastHeart = now;
        hearts();
      }
      if (s.mode === 'dance' && now - lastNote > NOTE_EVERY_MS && !calmRef.current) {
        lastNote = now;
        note();
      }

      const hidden = s.mode === 'hidden';
      const facing = hidden ? -1 : s.facing;
      const x = hidden ? g.width - g.size : s.x;
      const top = g.y - (g.size * FEET) / 100 - s.y + (hidden ? g.size * PEEK_SINK : 0);
      if (rootRef.current) {
        rootRef.current.style.transform = `translate3d(${Math.round(g.left + x)}px, ${Math.round(top)}px, 0)`;
      }
      if (shadowRef.current) {
        const k = Math.max(0.4, 1 - s.y / 260);
        shadowRef.current.style.transform = `translate(-50%, ${s.y}px) scale(${k})`;
      }
      if (s.ball && ballRef.current) {
        ballRef.current.style.transform = `translate3d(${g.left + s.ball.x}px, ${g.y - a.ball - s.ball.y}px, 0)`;
        ballSpinRef.current?.setAttribute('transform', `rotate(${(s.ball.spin * 180) / Math.PI})`);
      }

      const [lx, ly] = lookRef.current;
      const target = rig(s, now, [lx * facing, ly]);
      const cur = rigRef.current ?? target;
      const k = 1 - Math.exp(-RIG_RATE * sec);
      const kl = 1 - Math.exp(-LOOK_RATE * sec);
      const smooth: Rig = {
        ...target,
        lookX: mix(cur.lookX, target.lookX, kl),
        lookY: mix(cur.lookY, target.lookY, kl),
      };
      for (const name of SMOOTH) {
        (smooth[name] as number) = mix(cur[name] as number, target[name] as number, k);
      }
      rigRef.current = smooth;
      applyRig(figure, smooth);

      const next: View = {
        mode: s.mode,
        facing,
        eyes: target.eyes,
        mouth: target.mouth,
        blush: target.blush,
        prop: target.prop,
        lines: Math.floor(target.act * 5),
        mark: s.mark,
        ball: s.ball !== null,
        size: g.size,
        align: x < EDGE_PX ? 'left' : x > g.width - g.size - EDGE_PX ? 'right' : 'center',
        rec: recordingRef.current && g.call,
        wide: g.width >= BALL_MIN_WIDTH,
        call: g.call,
      };
      const nextKey = Object.values(next).join('|');
      if (nextKey !== key) {
        key = nextKey;
        setView(next);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [area, ctx, figure, hearts, note, say]);

  // Глаза следят за курсором.
  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height * 0.45);
      lookRef.current = [clamp(dx / LOOK_RANGE_PX, -1, 1), clamp(dy / LOOK_RANGE_PX, -1, 1)];
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // События приложения: кто-то вошёл, реакция, запись, ссылка скопирована и т. д.
  useEffect(
    () =>
      onMascot((event) => {
        if (event.type === 'recording') {
          recordingRef.current = event.on;
        } else if (event.type === 'ended') {
          recordingRef.current = false;
        }
        const s = stateRef.current;
        if (!s || s.mode === 'hidden' || s.mode === 'leave') {
          return;
        }
        stateRef.current = react(s, event, performance.now(), calmRef.current);
        switch (event.type) {
          case 'reaction':
            spawn([{ kind: 'emoji', x: 50, y: 8, text: event.emoji }], 1600);
            break;
          case 'chat':
            break;
          case 'recording':
            say(event.on ? 'recOn' : 'recOff');
            break;
          case 'copied':
            hearts(2);
            say('copied');
            break;
          case 'created':
            confetti();
            say('created');
            break;
          default: {
            const phrase = EVENT_PHRASES[event.type];
            if (phrase) {
              say(phrase);
            }
          }
        }
      }),
    [confetti, hearts, say, spawn],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      window.clearTimeout(bubbleTimer.current);
      pending.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  const handlePoke = useCallback(() => {
    const s = stateRef.current;
    if (!s) {
      return;
    }
    const { state, reaction } = poke(s, performance.now(), area(), calmRef.current);
    stateRef.current = state;
    switch (reaction) {
      case 'hop':
        hearts();
        if (Math.random() < POKE_PHRASE_CHANCE) {
          say(POKE_PHRASES[Math.floor(Math.random() * POKE_PHRASES.length)]);
        }
        break;
      case 'wake':
        say('wake');
        break;
      case 'angry':
        say('angry');
        break;
      case 'appear':
        localStorage.removeItem(HIDDEN_KEY);
        say('back');
        break;
    }
  }, [area, hearts, say]);

  const hide = useCallback(() => {
    const s = stateRef.current;
    if (!s) {
      return;
    }
    stateRef.current = leave(s, area());
    localStorage.setItem(HIDDEN_KEY, '1');
    setMenu(false);
    say('bye');
  }, [area, say]);

  const openMenu = useCallback(() => {
    const s = stateRef.current;
    if (!s || s.mode === 'hidden' || s.mode === 'leave') {
      return;
    }
    stateRef.current = hold(s, performance.now());
    setBubble(null);
    setMenu(true);
  }, []);

  const closeMenu = useCallback((focusBack: boolean) => {
    setMenu(false);
    const s = stateRef.current;
    if (s) {
      stateRef.current = release(s, performance.now());
    }
    if (focusBack) {
      buttonRef.current?.focus();
    }
  }, []);

  function choose(id: MenuItem['id']) {
    setMenu(false);
    if (id === 'hide') {
      hide();
      return;
    }
    const s = stateRef.current;
    if (!s) {
      return;
    }
    const now = performance.now();
    stateRef.current = startActivity(release(s, now), id, now, area(), Math.random);
    say(MENU_PHRASES[id]);
  }

  // Меню: фокус на первый пункт, закрытие кликом мимо и Escape.
  useEffect(() => {
    if (!menu) {
      return;
    }
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const onDown = (e: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        closeMenu(false);
      }
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu, closeMenu]);

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
      return;
    }
    e.preventDefault();
    const items = [
      ...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []),
    ];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const shift = e.key === 'ArrowDown' ? 1 : -1;
    items[(at + shift + items.length) % items.length]?.focus();
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 || !rootRef.current) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = rootRef.current.getBoundingClientRect();
    const press: Press = {
      sx: e.clientX,
      sy: e.clientY,
      ox: e.clientX - rect.left,
      oy: e.clientY - rect.top,
      dragging: false,
      samples: [{ t: performance.now(), x: e.clientX, y: e.clientY }],
    };
    if (e.pointerType === 'touch') {
      press.longPress = window.setTimeout(() => {
        if (pressRef.current === press && !press.dragging) {
          pressRef.current = null;
          openMenu();
        }
      }, LONG_PRESS_MS);
    }
    pressRef.current = press;
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const press = pressRef.current;
    const s = stateRef.current;
    if (!s) {
      return;
    }
    const now = performance.now();
    if (!press) {
      // Без нажатия курсор водят туда-сюда над маскотом — его гладят.
      const r = rub(rubRef.current, e.clientX, now);
      rubRef.current = r.rub;
      if (r.petting) {
        const petted = pet(s, now);
        stateRef.current = petted;
        if (petted.mode === 'pet' && s.mode !== 'pet') {
          say('pet');
        }
      }
      return;
    }
    press.samples = [...press.samples.slice(-8), { t: now, x: e.clientX, y: e.clientY }];
    if (!press.dragging) {
      const moved = Math.hypot(e.clientX - press.sx, e.clientY - press.sy);
      if (moved < DRAG_THRESHOLD_PX || s.mode === 'hidden' || s.mode === 'leave') {
        return;
      }
      press.dragging = true;
      window.clearTimeout(press.longPress);
      stateRef.current = grab(s, now);
      setMenu(false);
    }
    const g = groundRef.current;
    const x = e.clientX - press.ox - g.left;
    const y = g.y - (e.clientY - press.oy) - (g.size * FEET) / 100;
    const [vx] = velocity(press.samples);
    stateRef.current = dragTo(stateRef.current!, x, y, area(), vx);
  }

  function onPointerUp() {
    const press = pressRef.current;
    pressRef.current = null;
    if (!press) {
      return;
    }
    window.clearTimeout(press.longPress);
    if (!press.dragging) {
      handlePoke();
      return;
    }
    const [vx, vy] = velocity(press.samples);
    stateRef.current = drop(stateRef.current!, performance.now(), Math.random, vx, vy);
    if (Math.hypot(vx, vy) > THROW_PHRASE_SPEED) {
      say('whee');
    }
  }

  function onPointerCancel() {
    const press = pressRef.current;
    pressRef.current = null;
    window.clearTimeout(press?.longPress);
    if (press?.dragging) {
      stateRef.current = drop(stateRef.current!, performance.now(), Math.random);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handlePoke();
    }
  }

  function onContextMenu(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    openMenu();
  }

  function kick(dir: 1 | -1) {
    const s = stateRef.current;
    if (s) {
      stateRef.current = kickBall(s, dir, performance.now(), Math.random);
    }
  }

  const g = groundRef.current;
  const size = view?.size ?? g.size;
  const hidden = view?.mode === 'hidden';
  const align =
    view?.align === 'left'
      ? 'left-0'
      : view?.align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';
  const ballSize = Math.round(size * 0.26);
  const ball = stateRef.current?.ball;

  return (
    <>
      <div
        ref={rootRef}
        className="pointer-events-none fixed left-0 top-0 z-30 select-none"
        style={{
          width: size,
          height: size,
          clipPath: hidden ? `inset(0 0 ${PEEK_SINK * 100}% 0)` : undefined,
        }}
      >
        <div
          ref={shadowRef}
          aria-hidden
          className="absolute left-1/2 h-[6%] w-[46%] rounded-[50%] bg-ink/15"
          style={{ top: `${FEET - 3}%` }}
        />

        {bubble && !hidden && !menu ? (
          <div
            role="status"
            className={`absolute bottom-full mb-2 whitespace-nowrap rounded border border-line bg-canvas px-3 py-2 text-sm text-ink shadow-popover ${align}`}
          >
            {bubble}
          </div>
        ) : null}

        {menu && view ? (
          <div
            ref={menuRef}
            role="menu"
            aria-label={t('menu')}
            onKeyDown={onMenuKeyDown}
            className={`pointer-events-auto absolute bottom-full mb-2 w-56 rounded border border-line bg-canvas py-2 shadow-popover ${align}`}
          >
            {menuItems(view.call, calm, view.wide).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                onClick={() => choose(id)}
                className="flex h-10 w-full items-center gap-3 px-4 text-left text-sm text-ink hover:bg-canvas-card focus-visible:bg-canvas-card focus-visible:outline-none"
              >
                <Icon aria-hidden className="h-5 w-5 shrink-0 text-ink-slate" />
                {t(label)}
              </button>
            ))}
          </div>
        ) : null}

        <button
          ref={buttonRef}
          type="button"
          aria-label={hidden ? t('show') : t('label')}
          className="pointer-events-auto block h-full w-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={() => {
            rubRef.current = null;
          }}
          onKeyDown={onKeyDown}
          onContextMenu={onContextMenu}
        >
          <svg
            aria-hidden
            viewBox="0 0 100 100"
            width={size}
            height={size}
            className="overflow-visible"
            style={view?.facing === -1 ? { transform: 'scaleX(-1)' } : undefined}
          >
            {view ? (
              <MascotFigure
                refs={figure}
                gradientId={gradientId}
                eyes={view.eyes}
                mouth={view.mouth}
                blush={view.blush}
                prop={view.prop}
                lines={view.lines}
              />
            ) : null}
          </svg>
        </button>

        <svg
          aria-hidden
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          {view && !hidden ? (
            <MascotEffects
              mode={view.mode}
              facing={view.facing}
              mark={view.mark}
              rec={view.rec}
              calm={calm}
              fx={fx}
            />
          ) : null}
        </svg>
      </div>

      {view?.ball ? (
        <button
          ref={ballRef}
          type="button"
          aria-label={t('ball')}
          className="pointer-events-auto fixed left-0 top-0 z-30 cursor-pointer touch-none rounded-full"
          style={{
            width: ballSize,
            height: ballSize,
            transform: ball
              ? `translate3d(${g.left + ball.x}px, ${g.y - ballSize - ball.y}px, 0)`
              : undefined,
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            const rect = e.currentTarget.getBoundingClientRect();
            kick(e.clientX < rect.left + rect.width / 2 ? 1 : -1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              kick(Math.random() < 0.5 ? 1 : -1);
            }
          }}
        >
          <MascotBall spinRef={ballSpinRef} />
        </button>
      ) : null}
    </>
  );
}
