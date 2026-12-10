'use client';

import { createRef, useState, type CSSProperties, type RefObject } from 'react';
import type { Eyes, Mode, Mouth, Prop, Rig } from '../lib/mascot';

// Рисунок маскота (components/Mascot.tsx): синий «клевер» из четырёх лепестков с белыми
// глазами, ручками и ножками. Нарисован смотрящим вправо в квадрате 100×100, ноги стоят на
// y = FEET. Подвижные части двигает applyRig раз в кадр через атрибуты, без перерисовки React.

export const FEET = 97;
const BODY_BOTTOM = 83;
const SIT_DROP = 11;
const LOBE_R = 18.5;
const LOBES: [number, number][] = [
  [50, 29.5],
  [32.5, 47],
  [67.5, 47],
  [50, 64.5],
];
const EYE_Y = 45;
const EYE_X = [42.5, 57.5];
const SHOULDER_L: [number, number] = [19, 55];
const SHOULDER_R: [number, number] = [81, 55];
const HAND = 15;
const HIP_L: [number, number] = [42, 78];
const HIP_R: [number, number] = [58, 78];

// Палитра mymeet.ai: тело blueUltra, контур и ручки link, предметы — лайм бренда.
const BLUE = '#3246FE';
const BLUE_LIGHT = '#6E7EFF';
const BLUE_DEEP = '#2236E8';
const OUTLINE = '#0138C7';
const WHITE = '#FFFFFF';
const MOUTH = '#0B1466';
const BLUSH = '#FF8DB3';
const LIME = '#B1EC52';
const LIME_DARK = '#86C13A';
const PAPER_LINE = '#DDDEDF';
const WRITING = '#818AA3';
const PENCIL = '#F2C300';
const STEAM = '#B0C2DE';
const INK = '#212833';
const DANGER = '#CC3333';
const HEART = '#FF5C8A';
export const CONFETTI = [LIME, BLUE, '#32C1FE', PENCIL, '#8A38F5'];

export interface FigureRefs {
  body: RefObject<SVGGElement | null>;
  legs: RefObject<SVGGElement | null>;
  legL: RefObject<SVGGElement | null>;
  legR: RefObject<SVGGElement | null>;
  armL: RefObject<SVGGElement | null>;
  armR: RefObject<SVGGElement | null>;
  eyes: RefObject<SVGGElement | null>;
  mug: RefObject<SVGGElement | null>;
  page: RefObject<SVGPathElement | null>;
}

export function useFigureRefs(): FigureRefs {
  const [refs] = useState<FigureRefs>(() => ({
    body: createRef(),
    legs: createRef(),
    legL: createRef(),
    legR: createRef(),
    armL: createRef(),
    armR: createRef(),
    eyes: createRef(),
    mug: createRef(),
    page: createRef(),
  }));
  return refs;
}

function set(ref: RefObject<SVGElement | null>, transform: string) {
  ref.current?.setAttribute('transform', transform);
}

export function applyRig(refs: FigureRefs, r: Rig): void {
  const drop = r.sit * SIT_DROP - r.lift;
  set(
    refs.body,
    `translate(0 ${drop}) rotate(${r.tilt} 50 ${BODY_BOTTOM}) ` +
      `translate(50 ${BODY_BOTTOM}) scale(${r.sx} ${r.sy}) translate(-50 ${-BODY_BOTTOM})`,
  );
  set(refs.legs, `translate(0 ${drop})`);
  set(refs.legL, `rotate(${-r.legL} ${HIP_L[0]} ${HIP_L[1]})`);
  set(refs.legR, `rotate(${-r.legR} ${HIP_R[0]} ${HIP_R[1]})`);
  set(refs.armL, `rotate(${r.armL} ${SHOULDER_L[0]} ${SHOULDER_L[1]})`);
  set(refs.armR, `rotate(${-r.armR} ${SHOULDER_R[0]} ${SHOULDER_R[1]})`);
  set(
    refs.eyes,
    `translate(${r.lookX * 3.2} ${r.lookY * 2.6 + EYE_Y}) scale(1 ${r.open}) translate(0 ${-EYE_Y})`,
  );
  // Кружка почти не наклоняется вместе с рукой: кофе не проливается.
  set(refs.mug, `rotate(${r.armR * 0.85} ${SHOULDER_R[0]} ${SHOULDER_R[1] + HAND})`);
  set(
    refs.page,
    r.act > 0 && r.act < 1
      ? `translate(50 0) scale(${1 - 2 * r.act} 1) translate(-50 0)`
      : 'scale(0)',
  );
}

function Lobes() {
  return LOBES.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={LOBE_R} />);
}

function EyesShape({ kind }: { kind: Eyes }) {
  if (kind === 'happy' || kind === 'closed') {
    const d = (x: number) =>
      kind === 'happy'
        ? `M${x - 4.4} ${EYE_Y + 2} Q${x} ${EYE_Y - 5} ${x + 4.4} ${EYE_Y + 2}`
        : `M${x - 4.4} ${EYE_Y} Q${x} ${EYE_Y + 4.5} ${x + 4.4} ${EYE_Y}`;
    return (
      <g fill="none" stroke={WHITE} strokeWidth={3.2} strokeLinecap="round">
        {EYE_X.map((x) => (
          <path key={x} d={d(x)} />
        ))}
      </g>
    );
  }
  if (kind === 'dizzy') {
    return (
      <g fill="none" stroke={WHITE} strokeWidth={2} strokeLinecap="round">
        {EYE_X.map((x) => (
          <g key={x} className="origin-center [transform-box:fill-box] motion-safe:animate-spin">
            <path
              d={`M${x - 4.5} ${EYE_Y} a4.5 4.5 0 1 1 9 0 a3.2 3.2 0 1 1 -6.4 0 a1.8 1.8 0 1 1 3.6 0`}
            />
          </g>
        ))}
      </g>
    );
  }
  const [rx, ry] = kind === 'wide' ? [5.4, 8.2] : [4.6, 7.4];
  return (
    <g fill={WHITE}>
      {EYE_X.map((x) => (
        <ellipse key={x} cx={x} cy={EYE_Y} rx={rx} ry={ry} />
      ))}
    </g>
  );
}

function MouthShape({ kind }: { kind: Mouth }) {
  switch (kind) {
    case 'smile':
      return (
        <path
          d="M45.5 57 Q50 61.5 54.5 57"
          fill="none"
          stroke={MOUTH}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      );
    case 'o':
      return <ellipse cx={50} cy={59} rx={2.6} ry={3.2} fill={MOUTH} />;
    case 'yawn':
      return <ellipse cx={50} cy={59.5} rx={4.2} ry={5.6} fill={MOUTH} />;
    default:
      return null;
  }
}

function Arm({ at: [x, y] }: { at: [number, number] }) {
  return (
    <>
      <path
        d={`M${x} ${y} v${HAND - 4}`}
        stroke={OUTLINE}
        strokeWidth={6.5}
        strokeLinecap="round"
        fill="none"
      />
      <circle cx={x} cy={y + HAND} r={4.6} fill={OUTLINE} />
    </>
  );
}

function Leg({ at: [x, y] }: { at: [number, number] }) {
  return (
    <>
      <path d={`M${x} ${y} v12`} stroke={OUTLINE} strokeWidth={7} strokeLinecap="round" />
      <ellipse cx={x + 2.5} cy={y + 15.5} rx={6} ry={3.6} fill={OUTLINE} />
    </>
  );
}

const PAGE_LEFT = 'M50 64 Q41 61 33 62.5 L33 76 Q41 74.5 50 77 Z';
const PAGE_RIGHT = 'M50 64 Q59 61 67 62.5 L67 76 Q59 74.5 50 77 Z';

function Book({ pageRef }: { pageRef: RefObject<SVGPathElement | null> }) {
  return (
    <g strokeLinejoin="round">
      <path
        d="M50 66 Q40 62.5 31 64 L31 78 Q40 76.5 50 79 Q60 76.5 69 78 L69 64 Q60 62.5 50 66 Z"
        fill={LIME}
        stroke={LIME_DARK}
        strokeWidth={0.8}
      />
      <path d={PAGE_LEFT} fill={WHITE} stroke={PAPER_LINE} strokeWidth={0.6} />
      <path d={PAGE_RIGHT} fill={WHITE} stroke={PAPER_LINE} strokeWidth={0.6} />
      <path
        d="M36 66.5 L47 67.5 M36 69.5 L47 70.5 M36 72.5 L44 73.3 M53 67.5 L64 66.5 M53 70.5 L64 69.5 M53 73.3 L61 72.5"
        stroke={PAPER_LINE}
        strokeWidth={0.9}
        strokeLinecap="round"
      />
      <path
        ref={pageRef}
        d={PAGE_RIGHT}
        fill={WHITE}
        stroke={PAPER_LINE}
        strokeWidth={0.6}
        transform="scale(0)"
      />
    </g>
  );
}

const NOTE_WIDTHS = [22, 17, 24, 13];

function Notes({ lines }: { lines: number }) {
  return (
    <g>
      <rect
        x={34}
        y={60}
        width={32}
        height={22}
        rx={1.5}
        fill={WHITE}
        stroke={PAPER_LINE}
        strokeWidth={0.8}
      />
      <rect
        x={45}
        y={58}
        width={10}
        height={4}
        rx={1}
        fill={LIME}
        stroke={LIME_DARK}
        strokeWidth={0.6}
      />
      <g stroke={WRITING} strokeWidth={1} strokeLinecap="round">
        {NOTE_WIDTHS.slice(0, lines).map((w, i) => (
          <path key={i} d={`M38 ${66 + i * 4} h${w}`} />
        ))}
      </g>
    </g>
  );
}

// Карандаш и кружка нарисованы в руке, опущенной вниз (кисть в SHOULDER_R + HAND).
function Pencil() {
  return (
    <g strokeLinecap="round">
      <path d="M83.2 65.9 L82.4 67.4" stroke={BLUSH} strokeWidth={2.6} />
      <path d="M82.4 67.4 L75.6 80.2" stroke={PENCIL} strokeWidth={2.6} />
      <path d="M75.6 80.2 L74.8 81.8" stroke={INK} strokeWidth={1.6} />
    </g>
  );
}

function Mug() {
  return (
    <g>
      <g fill="none" stroke={STEAM} strokeWidth={1.2} strokeLinecap="round">
        {[84, 88].map((x, i) => (
          <path
            key={x}
            d={`M${x} 60 q-1.5 -2 0 -4 q1.5 -2 0 -4`}
            className="motion-safe:animate-mascot-steam"
            style={{ animationDelay: `${i * 600}ms` }}
          />
        ))}
      </g>
      <path
        d="M91 66 q3.5 0 3.5 3.5 q0 3.5 -3.5 3.5"
        fill="none"
        stroke={LIME_DARK}
        strokeWidth={1.8}
      />
      <rect
        x={81}
        y={63}
        width={10}
        height={11}
        rx={1.8}
        fill={LIME}
        stroke={LIME_DARK}
        strokeWidth={0.9}
      />
      <rect x={81.5} y={66.2} width={9} height={2.4} fill={WHITE} />
    </g>
  );
}

export function MascotFigure({
  refs,
  gradientId,
  eyes,
  mouth,
  blush,
  prop,
  lines,
}: {
  refs: FigureRefs;
  gradientId: string;
  eyes: Eyes;
  mouth: Mouth;
  blush: boolean;
  prop: Prop;
  /** Сколько строк уже написано в блокноте. */
  lines: number;
}) {
  return (
    <>
      <defs>
        <radialGradient id={gradientId} gradientUnits="userSpaceOnUse" cx={38} cy={26} r={66}>
          <stop offset={0} stopColor={BLUE_LIGHT} />
          <stop offset={0.5} stopColor={BLUE} />
          <stop offset={1} stopColor={BLUE_DEEP} />
        </radialGradient>
      </defs>
      <g ref={refs.legs}>
        <g ref={refs.legL}>
          <Leg at={HIP_L} />
        </g>
        <g ref={refs.legR}>
          <Leg at={HIP_R} />
        </g>
      </g>
      <g ref={refs.body}>
        {/* Контур — те же лепестки потолще под заливкой: обводится только внешний край. */}
        <g fill={OUTLINE} stroke={OUTLINE} strokeWidth={5}>
          <Lobes />
        </g>
        <g fill={`url(#${gradientId})`}>
          <Lobes />
        </g>
        <ellipse
          cx={40}
          cy={20}
          rx={6.5}
          ry={3.4}
          transform="rotate(-30 40 20)"
          fill={WHITE}
          opacity={0.45}
        />
        <circle cx={48} cy={16.5} r={1.6} fill={WHITE} opacity={0.55} />
        {blush ? (
          <g fill={BLUSH} opacity={0.6}>
            <ellipse cx={35} cy={54.5} rx={4.4} ry={2.4} />
            <ellipse cx={65} cy={54.5} rx={4.4} ry={2.4} />
          </g>
        ) : null}
        <g ref={refs.eyes}>
          <EyesShape kind={eyes} />
        </g>
        <MouthShape kind={mouth} />
        {prop === 'book' ? <Book pageRef={refs.page} /> : null}
        {prop === 'notes' ? <Notes lines={lines} /> : null}
        <g ref={refs.armL}>
          <Arm at={SHOULDER_L} />
        </g>
        <g ref={refs.armR}>
          {prop === 'mug' ? (
            <g ref={refs.mug}>
              <Mug />
            </g>
          ) : null}
          <Arm at={SHOULDER_R} />
          {prop === 'notes' ? <Pencil /> : null}
        </g>
      </g>
    </>
  );
}

export interface Fx {
  id: number;
  kind: 'heart' | 'emoji' | 'note' | 'confetti';
  x: number;
  y: number;
  text?: string;
  dx?: number;
  dy?: number;
  turn?: number;
  color?: string;
}

const HEART_PATH =
  'M0 4 C-6 0 -6 -5 -2.6 -5.6 C-1.2 -5.8 -0.3 -5 0 -4 C0.3 -5 1.2 -5.8 2.6 -5.6 C6 -5 6 0 0 4 Z';
const SPARKLE_PATH = 'M0 -3.5 L1 -1 L3.5 0 L1 1 L0 3.5 L-1 1 L-3.5 0 L-1 -1 Z';

/**
 * Всё, что вокруг маскота и не должно отражаться, когда он смотрит влево: «z» во сне, звёздочки,
 * знак над головой, точка записи, сердечка, ноты, эмодзи, конфетти. Тот же квадрат 100×100.
 */
export function MascotEffects({
  mode,
  facing,
  mark,
  rec,
  calm,
  fx,
}: {
  mode: Mode;
  facing: 1 | -1;
  mark: '?' | '!' | null;
  rec: boolean;
  calm: boolean;
  fx: Fx[];
}) {
  return (
    <>
      {mode === 'sleep' ? (
        <g
          transform={`translate(${50 + 20 * facing} 16)`}
          fill={INK}
          fontSize={11}
          fontWeight={600}
        >
          {[0, 900, 1800].map((delay, i) => (
            <text
              key={delay}
              x={calm ? i * 6 : 0}
              y={calm ? -i * 6 : 0}
              className={calm ? undefined : 'animate-mascot-zzz opacity-0'}
              style={{ animationDelay: `${delay}ms` }}
            >
              z
            </text>
          ))}
        </g>
      ) : null}
      {mode === 'dizzy' ? (
        <g
          fill={PENCIL}
          className="motion-safe:animate-[spin_1.6s_linear_infinite]"
          style={{ transformOrigin: '50px 8px' }}
        >
          {[0, 120, 240].map((deg) => {
            const a = (deg * Math.PI) / 180;
            return (
              <path
                key={deg}
                d={SPARKLE_PATH}
                transform={`translate(${50 + 13 * Math.cos(a)} ${8 + 13 * Math.sin(a)})`}
              />
            );
          })}
        </g>
      ) : null}
      {mark ? (
        <text
          key={mark}
          x={50 + 24 * facing}
          y={10}
          fontSize={20}
          fontWeight={700}
          fill={INK}
          textAnchor="middle"
          className="origin-center [transform-box:fill-box] motion-safe:animate-mascot-pop"
        >
          {mark}
        </text>
      ) : null}
      {rec ? (
        <circle
          cx={50 - 26 * facing}
          cy={16}
          r={4}
          fill={DANGER}
          stroke={WHITE}
          strokeWidth={1.4}
          className="motion-safe:animate-pulse"
        />
      ) : null}
      {fx.map((f) => (
        <g key={f.id} transform={`translate(${f.x} ${f.y})`}>
          {f.kind === 'heart' ? (
            <path
              d={HEART_PATH}
              fill={HEART}
              transform="scale(1.3)"
              className="motion-safe:animate-mascot-float"
            />
          ) : null}
          {f.kind === 'emoji' || f.kind === 'note' ? (
            <text
              textAnchor="middle"
              fontSize={f.kind === 'emoji' ? 20 : 14}
              fontWeight={700}
              fill={INK}
              className={
                f.kind === 'emoji'
                  ? 'motion-safe:animate-mascot-rise'
                  : 'motion-safe:animate-mascot-float'
              }
            >
              {f.text}
            </text>
          ) : null}
          {f.kind === 'confetti' ? (
            <rect
              x={-1.6}
              y={-2.6}
              width={3.2}
              height={5.2}
              fill={f.color}
              className="motion-safe:animate-mascot-confetti"
              style={
                {
                  '--dx': `${f.dx}px`,
                  '--dy': `${f.dy}px`,
                  '--turn': `${f.turn}deg`,
                } as CSSProperties
              }
            />
          ) : null}
        </g>
      ))}
    </>
  );
}

/** Мяч для игры: лаймовый, как теннисный. Крутится через spinRef. */
export function MascotBall({ spinRef }: { spinRef: RefObject<SVGGElement | null> }) {
  return (
    <svg aria-hidden viewBox="-10 -10 20 20" className="h-full w-full overflow-visible">
      <g ref={spinRef}>
        <circle r={9.2} fill={LIME} stroke={LIME_DARK} strokeWidth={1.2} />
        <path
          d="M-6.5 -6.5 C-2 -3 -2 3 -6.5 6.5 M6.5 -6.5 C2 -3 2 3 6.5 6.5"
          stroke={WHITE}
          strokeWidth={1.4}
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
