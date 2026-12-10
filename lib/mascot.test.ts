import { describe, expect, it } from 'vitest';
import {
  appear,
  BALL_GAME_MS,
  DIZZY_SPEED,
  drop,
  grab,
  hold,
  initialState,
  kickBall,
  leave,
  MAX_KICKS,
  pet,
  poke,
  react,
  release,
  rig,
  rub,
  RUB_TURNS,
  SLEEP_AFTER_MS,
  SPAM_CLICKS,
  startActivity,
  step,
  stepBall,
  type Area,
  type Ctx,
  type MascotState,
  type Mode,
  type Rub,
} from './mascot';

const AREA: Area = { width: 600, size: 76, ball: 20 };
const MAX = AREA.width - AREA.size;
const CTX: Ctx = { calm: false, call: false, recording: false, hour: 15 };
const fixed = (value: number) => () => value;

function base(over: Partial<MascotState> = {}): MascotState {
  return { ...initialState(0, AREA, fixed(0.5)), mode: 'idle', until: 1e9, ...over };
}

function run(s: MascotState, ms: number, start = 0, rng = fixed(0.99), ctx = CTX) {
  let state = s;
  for (let t = 16; t <= ms; t += 16) {
    state = step(state, 16, start + t, AREA, rng, ctx);
  }
  return state;
}

describe('step', () => {
  it('идёт к цели и останавливается на ней', () => {
    const s = run(base({ x: 100, mode: 'walk', target: 160 }), 3000);
    expect(s.mode).toBe('idle');
    expect(s.x).toBe(160);
  });

  it('смотрит туда, куда идёт', () => {
    const s = step(base({ x: 300, mode: 'walk', target: 100 }), 16, 16, AREA, fixed(0.99), CTX);
    expect(s.facing).toBe(-1);
  });

  it('после прыжка приземляется на землю', () => {
    const s = run(base({ mode: 'jump', vy: 420 }), 2000);
    expect(s.y).toBe(0);
    expect(s.mode).toBe('idle');
  });

  it('не выходит за полосу, если она сузилась', () => {
    const s = step(base({ x: 900 }), 16, 16, AREA, fixed(0.99), CTX);
    expect(s.x).toBe(MAX);
  });

  it('заскучав, зевает и засыпает, а выспавшись, просыпается сам', () => {
    let s = step(base({ until: 0 }), 16, SLEEP_AFTER_MS + 1, AREA, fixed(0.5), CTX);
    expect(s.mode).toBe('yawn');
    s = run(s, 2000, SLEEP_AFTER_MS + 1);
    expect(s.mode).toBe('sleep');
    s = step(s, 16, SLEEP_AFTER_MS + 200_000, AREA, fixed(0.5), CTX);
    expect(s.mode).toBe('idle');
    expect(s.lastActive).toBe(SLEEP_AFTER_MS + 200_000);
  });

  it('сам выбирает занятия: читает, пьёт кофе, танцует', () => {
    const seen = new Set<Mode>();
    for (let i = 0; i < 100; i++) {
      seen.add(step(base({ until: 0 }), 16, 16, AREA, fixed(i / 100), CTX).mode);
    }
    for (const mode of ['walk', 'read', 'coffee', 'dance', 'sit', 'look', 'chase'] as Mode[]) {
      expect(seen).toContain(mode);
    }
    expect(seen).not.toContain('notes');
  });

  it('на звонке вместо книжки конспектирует, а пока идёт запись — почти только это', () => {
    const call = { ...CTX, call: true };
    const modes = (ctx: Ctx) =>
      Array.from({ length: 100 }, (_, i) =>
        step(base({ until: 0 }), 16, 16, AREA, fixed(i / 100), ctx),
      ).map((s) => s.mode);
    expect(modes(call)).not.toContain('read');
    const recording = modes({ ...call, recording: true }).filter((m) => m === 'notes').length;
    expect(recording).toBeGreaterThan(modes(call).filter((m) => m === 'notes').length * 3);
  });

  it('на узкой полосе в мяч не играет', () => {
    const narrow: Area = { width: 300, size: 60, ball: 16 };
    for (let i = 0; i < 100; i++) {
      const s = step(base({ until: 0, x: 0 }), 16, 16, narrow, fixed(i / 100), CTX);
      expect(s.mode).not.toBe('chase');
    }
  });

  it('в спокойном режиме никуда не ходит и не прыгает', () => {
    const s = run(base({ x: 200, until: 0 }), 30_000, 0, fixed(0.1), { ...CTX, calm: true });
    expect(s.x).toBe(200);
    expect(s.y).toBe(0);
  });

  it('убегает за край и прячется, мяч уносит', () => {
    const ball = { x: 100, y: 0, vx: 0, vy: 0, spin: 0 };
    const s = run(leave(base({ x: 400, ball }), AREA), 3000);
    expect(s.mode).toBe('hidden');
    expect(s.x).toBeGreaterThan(MAX);
    expect(s.ball).toBeNull();
  });
});

describe('poke', () => {
  it('прыгает от клика', () => {
    const { state, reaction } = poke(base(), 1000, AREA);
    expect(reaction).toBe('hop');
    expect(state.mode).toBe('jump');
    expect(state.vy).toBeGreaterThan(0);
  });

  it('просыпается от клика', () => {
    const { state, reaction } = poke(base({ mode: 'sleep' }), 1000, AREA);
    expect(reaction).toBe('wake');
    expect(state.mode).toBe('jump');
  });

  it(`после ${SPAM_CLICKS} кликов подряд убегает на другой край`, () => {
    let s = base({ x: 50 });
    let reaction = '';
    for (let i = 0; i < SPAM_CLICKS; i++) {
      ({ state: s, reaction } = poke({ ...s, y: 0 }, 1000 + i * 100, AREA));
    }
    expect(reaction).toBe('angry');
    expect(s.mode).toBe('run');
    expect(s.target).toBe(MAX);
  });

  it('медленные клики не злят', () => {
    let s = base();
    let reaction = '';
    for (let i = 0; i < SPAM_CLICKS; i++) {
      ({ state: s, reaction } = poke({ ...s, y: 0 }, 1000 + i * 2000, AREA));
    }
    expect(reaction).toBe('hop');
  });

  it('спрятанный по клику возвращается', () => {
    const { state, reaction } = poke(base({ mode: 'hidden', x: 700 }), 1000, AREA);
    expect(reaction).toBe('appear');
    expect(state.x).toBe(MAX);
    expect(state.mode).toBe('wave');
  });
});

describe('перетаскивание и бросок', () => {
  it('отпущенный в воздухе падает, на земле просто стоит', () => {
    expect(drop(grab(base({ y: 80 }), 0), 0, fixed(0.5)).mode).toBe('air');
    expect(drop(grab(base({ y: 0 }), 0), 0, fixed(0.5)).mode).toBe('idle');
  });

  it('брошенный летит, отскакивает от стены и остаётся в полосе', () => {
    let s = drop(grab(base({ x: 400, y: 100 }), 0), 0, fixed(0.5), 900, 200);
    let bounced = false;
    for (let t = 16; t < 3000 && s.mode === 'air'; t += 16) {
      s = step(s, 16, t, AREA, fixed(0.5), CTX);
      bounced ||= s.vx < 0;
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(MAX);
    }
    expect(bounced).toBe(true);
    expect(s.y).toBe(0);
  });

  it('от сильного броска о землю кружится голова, от мягкого — нет', () => {
    const hard = run(drop(grab(base({ y: 10 }), 0), 0, fixed(0.5), 0, -DIZZY_SPEED - 200), 200);
    expect(hard.mode).toBe('dizzy');
    const soft = run(drop(grab(base({ y: 10 }), 0), 0, fixed(0.5), 0, -100), 200);
    expect(soft.mode).toBe('idle');
  });

  it('скорость броска ограничена', () => {
    const s = drop(grab(base({ y: 50 }), 0), 0, fixed(0.5), 10_000, 0);
    expect(Math.abs(s.vx)).toBeLessThan(10_000);
  });
});

describe('мяч', () => {
  it('прыгает, катится, останавливается и не вылетает за полосу', () => {
    let b = { x: 300, y: 50, vx: 700, vy: 300, spin: 0 };
    for (let i = 0; i < 1000; i++) {
      b = stepBall(b, 0.016, AREA);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x).toBeLessThanOrEqual(AREA.width - AREA.ball);
      expect(b.y).toBeGreaterThanOrEqual(0);
    }
    expect(b.vx).toBe(0);
    expect(b.vy).toBe(0);
    expect(b.y).toBe(0);
  });

  it('из меню достаёт мяч, догоняет и пинает его', () => {
    let s = startActivity(base({ x: 100 }), 'ball', 0, AREA, fixed(0.5));
    expect(s.mode).toBe('chase');
    expect(s.ball).not.toBeNull();
    for (let t = 16; t < 8000 && s.kicks === 0; t += 16) {
      s = step(s, 16, t, AREA, fixed(0.5), CTX);
    }
    expect(s.kicks).toBe(1);
  });

  it(`после ${MAX_KICKS} ударов или по времени подбирает мяч`, () => {
    let s = startActivity(base({ x: 100 }), 'ball', 0, AREA, fixed(0.5));
    for (let t = 16; t < BALL_GAME_MS + 30_000 && s.ball; t += 16) {
      s = step(s, 16, t, AREA, fixed(0.5), CTX);
    }
    expect(s.ball).toBeNull();
    expect(s.kicks).toBe(0);
  });

  it('пнули мяч — бросает книжку и бежит играть', () => {
    const ball = { x: 300, y: 0, vx: 0, vy: 0, spin: 0 };
    const s = kickBall(base({ mode: 'read', ball }), -1, 1000, fixed(0.5));
    expect(s.mode).toBe('chase');
    expect(s.ball!.vx).toBeLessThan(0);
    expect(s.ball!.vy).toBeGreaterThan(0);
  });
});

describe('поглаживание', () => {
  function rubAt(xs: number[], dt = 80): boolean {
    let r: Rub | null = null;
    let petting = false;
    xs.forEach((x, i) => {
      ({ rub: r, petting } = rub(r, x, i * dt));
    });
    return petting;
  }

  it(`${RUB_TURNS} смены направления подряд — это поглаживание`, () => {
    expect(rubAt([0, 20, 0, 20, 0])).toBe(true);
  });

  it('просто провести курсором — не поглаживание', () => {
    expect(rubAt([0, 10, 20, 30, 40, 50])).toBe(false);
    expect(rubAt([0, 20, 0, 20, 0], 800)).toBe(false);
  });

  it('гладят — жмурится, в руках и во сне не замечает', () => {
    expect(pet(base(), 0).mode).toBe('pet');
    expect(pet(base({ mode: 'drag' }), 0).mode).toBe('drag');
    expect(pet(base({ mode: 'sleep' }), 0).mode).toBe('sleep');
  });
});

describe('меню и события', () => {
  it('пока открыто меню, стоит на месте, а закрыли — идёт дальше', () => {
    const held = hold(base({ mode: 'walk', target: 500 }), 100);
    expect(run(held, 5000, 100).mode).toBe('idle');
    expect(release(held, 200).until).toBe(800);
  });

  it('«Вздремнуть» — зевает, потом спит', () => {
    const s = startActivity(base(), 'sleep', 0, AREA, fixed(0.5));
    expect(s.mode).toBe('yawn');
    expect(run(s, 2500).mode).toBe('sleep');
  });

  it('из меню ничего не начинает, пока в руках', () => {
    expect(startActivity(base({ mode: 'drag' }), 'dance', 0, AREA, fixed(0.5)).mode).toBe('drag');
  });

  it('машет, когда кто-то пришёл, и просыпается ради этого', () => {
    expect(react(base({ mode: 'sleep' }), { type: 'join' }, 500).mode).toBe('wave');
    expect(react(base({ mode: 'hidden' }), { type: 'join' }, 500).mode).toBe('hidden');
  });

  it('началась запись — конспектирует, кончилась — бросает', () => {
    const on = react(base(), { type: 'recording', on: true }, 0);
    expect(on.mode).toBe('notes');
    expect(react(on, { type: 'recording', on: false }, 10).mode).toBe('idle');
  });

  it('запись началась посреди игры в мяч — после прыжка убирает мяч и конспектирует', () => {
    const ball = { x: 300, y: 0, vx: 0, vy: 0, spin: 0 };
    const recording = { ...CTX, call: true, recording: true };
    const s = run(base({ mode: 'jump', vy: 300, ball }), 6000, 0, fixed(0.5), recording);
    expect(s.mode).toBe('notes');
    expect(s.ball).toBeNull();
  });

  it('новое сообщение — знак «!», без смены занятия', () => {
    const s = react(base({ mode: 'read' }), { type: 'chat' }, 0);
    expect(s.mode).toBe('read');
    expect(s.mark).toBe('!');
    expect(step(s, 16, 5000, AREA, fixed(0.5), CTX).mark).toBeNull();
  });

  it('на 404 озирается с «?», на ошибке — кружится голова', () => {
    const lost = react(base(), { type: 'lost' }, 0);
    expect(lost.mode).toBe('look');
    expect(lost.mark).toBe('?');
    expect(react(base(), { type: 'error' }, 0).mode).toBe('dizzy');
  });

  it('встреча создана — прыгает, в спокойном режиме машет', () => {
    expect(react(base(), { type: 'created' }, 0).mode).toBe('jump');
    expect(react(base(), { type: 'created' }, 0, true).mode).toBe('wave');
  });

  it('появляется у правого края', () => {
    expect(appear(base({ mode: 'hidden' }), 0, AREA).x).toBe(MAX);
  });
});

describe('поза', () => {
  const MODES: Mode[] = [
    'idle',
    'walk',
    'run',
    'leave',
    'hidden',
    'jump',
    'air',
    'drag',
    'dizzy',
    'wave',
    'pet',
    'yawn',
    'sleep',
    'chase',
    'kick',
    'read',
    'notes',
    'coffee',
    'dance',
    'look',
    'sit',
  ];

  it('у каждого занятия поза с конечными числами в разумных пределах', () => {
    for (const mode of MODES) {
      for (const now of [0, 130, 1700, 2900, 3300, 7999]) {
        const r = rig(base({ mode, vy: 100, vx: 300 }), now, [1, -1]);
        for (const value of [r.lift, r.sx, r.sy, r.tilt, r.armL, r.armR, r.legL, r.legR]) {
          expect(Number.isFinite(value)).toBe(true);
        }
        expect(Math.abs(r.tilt)).toBeLessThanOrEqual(40);
        expect(r.armL).toBeGreaterThanOrEqual(-150);
        expect(r.armR).toBeLessThanOrEqual(190);
        expect(r.open).toBeGreaterThan(0);
        expect(r.open).toBeLessThanOrEqual(1);
        expect(r.act).toBeGreaterThanOrEqual(0);
        expect(r.act).toBeLessThanOrEqual(1);
      }
    }
  });

  it('с книжкой, блокнотом и во сне сидит, с кружкой стоит', () => {
    expect(rig(base({ mode: 'read' }), 0, [0, 0])).toMatchObject({ sit: 1, prop: 'book' });
    expect(rig(base({ mode: 'notes' }), 0, [0, 0])).toMatchObject({ sit: 1, prop: 'notes' });
    expect(rig(base({ mode: 'sleep' }), 0, [0, 0])).toMatchObject({ sit: 1, eyes: 'closed' });
    expect(rig(base({ mode: 'coffee' }), 0, [0, 0])).toMatchObject({ sit: 0, prop: 'mug' });
  });

  it('глаза следят за курсором, когда ничем не заняты', () => {
    const r = rig(base(), 1000, [0.5, -0.3]);
    expect([r.lookX, r.lookY]).toEqual([0.5, -0.3]);
  });

  it('моргает раз в несколько секунд', () => {
    expect(rig(base(), 80, [0, 0]).open).toBeLessThan(0.2);
    expect(rig(base(), 1000, [0, 0]).open).toBe(1);
  });
});
