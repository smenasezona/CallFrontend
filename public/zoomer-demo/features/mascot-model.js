// Поведение маскота — порт lib/mascot.ts из Next.js-версии (собран tsc), чистые функции без DOM.
// В демке он тише: в звонке почти не ходит, не танцует, не прыгает сам и не зовёт играть в мяч.
// Маскот живёт на «земле»: x — левый край маскота от начала полосы, по которой он ходит,
// y — высота над землёй. У мяча так же. Время в миллисекундах, скорости в пикселях в секунду.
export const GRAVITY = 700;
export const JUMP_SPEED = 300;
export const WALK_SPEED = 28;
export const RUN_SPEED = 220;
export const CHASE_SPEED = 150;
export const SLEEP_AFTER_MS = 90_000;
export const SPAM_CLICKS = 5;
export const SPAM_WINDOW_MS = 3000;
/** С такой скоростью удара о землю брошенный маскот приземляется с кружащейся головой. */
export const DIZZY_SPEED = 1100;
export const MAX_THROW = 1100;
export const MAX_KICKS = 8;
export const BALL_GAME_MS = 25_000;
/** На полосе уже этой в мяч не играет: негде бегать. */
export const BALL_MIN_WIDTH = 320;
export const RUB_TURNS = 3;
const RUB_WINDOW_MS = 1200;
const RUB_STEP_PX = 3;
const BALL_GRAVITY = 1500;
const BALL_BOUNCE = 0.55;
const BALL_REST_SPEED = 80;
const BALL_FRICTION = 1.4;
const WALL_BOUNCE = 0.5;
const WAVE_MS = 1600;
const YAWN_MS = 1800;
const DIZZY_MS = 2200;
const KICK_MS = 260;
const PET_MS = 900;
const LOOK_MS = 3000;
const CHAT_MARK_MS = 1500;
const MIN_WALK = 60;
const RECORDING_NOTES_MS = 30 * 60_000;
function maxX(area) {
    return Math.max(0, area.width - area.size);
}
function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
function between(rng, min, max) {
    return min + rng() * (max - min);
}
function pause(rng) {
    return between(rng, 1500, 5000);
}
export function initialState(now, area, rng) {
    return {
        x: Math.round(rng() * maxX(area)),
        y: 0,
        vx: 0,
        vy: 0,
        mode: 'wave',
        facing: 1,
        target: 0,
        until: now + WAVE_MS,
        since: now,
        lastActive: now,
        clicks: [],
        landed: 0,
        ball: null,
        kicks: 0,
        gameUntil: 0,
        mark: null,
        markUntil: 0,
    };
}
/** Занят ли маскот так, что его нельзя отвлечь: в руках, в полёте, убегает или спрятан. */
function busy(s) {
    return (s.mode === 'drag' ||
        s.mode === 'air' ||
        s.mode === 'jump' ||
        s.mode === 'leave' ||
        s.mode === 'hidden');
}
function weights(area, ctx) {
    const study = ctx.call ? 'notes' : 'read';
    if (ctx.calm) {
        return [
            ['idle', 4],
            ['wave', 1],
            ['sit', 2],
            [study, ctx.recording ? 8 : 2],
            ['coffee', 1],
        ];
    }
    const night = ctx.hour >= 23 || ctx.hour < 6;
    return [
        ['walk', 5],
        ['idle', 14],
        ['wave', 1],
        ['look', 5],
        ['sit', 12],
        [study, ctx.recording ? 30 : 8],
        ['coffee', 6],
        ['yawn', night ? 3 : 0],
    ];
}
function choose(list, rng) {
    const total = list.reduce((sum, [, w]) => sum + w, 0);
    let r = rng() * total;
    for (const [pick, w] of list) {
        if (r < w) {
            return pick;
        }
        r -= w;
    }
    return 'idle';
}
/** Мяч вылетает из руки маскота вперёд. */
function toss(s, area) {
    const center = s.x + area.size / 2;
    const x = center + s.facing * area.size * 0.4 - area.ball / 2;
    return {
        x: clamp(x, 0, Math.max(0, area.width - area.ball)),
        y: area.size * 0.5,
        vx: s.facing * 160,
        vy: 260,
        spin: 0,
    };
}
function begin(s, what, now, area, rng) {
    const base = { ...s, since: now, vx: 0, vy: 0, mark: null };
    switch (what) {
        case 'walk': {
            const max = maxX(area);
            let target = Math.round(rng() * max);
            if (Math.abs(target - s.x) < MIN_WALK) {
                target = s.x + MIN_WALK <= max ? s.x + MIN_WALK : Math.max(0, s.x - MIN_WALK);
            }
            return { ...base, mode: 'walk', target };
        }
        case 'hop':
            return { ...base, mode: 'jump', vy: JUMP_SPEED * 0.7 };
        case 'wave':
            return { ...base, mode: 'wave', until: now + WAVE_MS };
        case 'look':
            return { ...base, mode: 'look', until: now + LOOK_MS, mark: '?', markUntil: now + LOOK_MS };
        case 'sit':
            return { ...base, mode: 'sit', until: now + between(rng, 6000, 12_000) };
        case 'read':
        case 'notes':
            return { ...base, mode: what, until: now + between(rng, 8000, 14_000) };
        case 'coffee':
            return { ...base, mode: 'coffee', until: now + between(rng, 7000, 10_000) };
        case 'dance':
            return { ...base, mode: 'dance', until: now + between(rng, 5000, 7000) };
        case 'yawn':
            return { ...base, mode: 'yawn', until: now + YAWN_MS };
        case 'ball':
            return {
                ...base,
                mode: 'chase',
                ball: s.ball ?? toss(s, area),
                kicks: s.ball ? s.kicks : 0,
                gameUntil: now + BALL_GAME_MS,
            };
        default:
            return { ...base, mode: 'idle', until: now + pause(rng) };
    }
}
/**
 * Следующее занятие, когда текущее закончилось. Мяч на полу — сначала доиграть, но если идёт
 * запись, мяч в карман и за блокнот.
 */
function next(s, now, area, rng, ctx) {
    if (s.ball && ctx.recording) {
        return begin({ ...s, ball: null, kicks: 0 }, 'notes', now, area, rng);
    }
    if (s.ball) {
        return { ...s, mode: 'chase', since: now, mark: null };
    }
    if (now - s.lastActive > SLEEP_AFTER_MS) {
        return begin(s, 'yawn', now, area, rng);
    }
    return begin(s, choose(weights(area, ctx), rng), now, area, rng);
}
function moveTo(s, target, speed, sec) {
    const dir = Math.sign(target - s.x);
    const facing = dir > 0 ? 1 : dir < 0 ? -1 : s.facing;
    const moved = s.x + dir * speed * sec;
    const arrived = dir === 0 || (dir > 0 ? moved >= target : moved <= target);
    return { state: { ...s, facing, x: arrived ? target : moved }, arrived };
}
export function stepBall(b, sec, area) {
    let { x, y, vx, vy } = b;
    vy -= BALL_GRAVITY * sec;
    x += vx * sec;
    y += vy * sec;
    const max = Math.max(0, area.width - area.ball);
    if (x < 0) {
        x = 0;
        vx = Math.abs(vx) * WALL_BOUNCE;
    }
    else if (x > max) {
        x = max;
        vx = -Math.abs(vx) * WALL_BOUNCE;
    }
    if (y <= 0) {
        y = 0;
        vy = vy < -BALL_REST_SPEED ? -vy * BALL_BOUNCE : 0;
        if (vy === 0) {
            vx *= Math.max(0, 1 - BALL_FRICTION * sec);
            if (Math.abs(vx) < 5) {
                vx = 0;
            }
        }
    }
    return { x, y, vx, vy, spin: b.spin + (vx * sec) / (area.ball / 2) };
}
/** Игра в мяч: бежит к мячу и пинает его, а когда игра кончилась, подбирает. */
function chase(s, now, area, rng, sec) {
    const ball = s.ball;
    if (!ball) {
        return { ...s, mode: 'idle', since: now, until: now + pause(rng) };
    }
    const center = s.x + area.size / 2;
    const ballCenter = ball.x + area.ball / 2;
    const gap = ballCenter - center;
    const reach = area.size * 0.4 + area.ball / 2;
    const toBall = gap >= 0 ? 1 : -1;
    if (Math.abs(gap) <= reach && ball.y < area.ball) {
        if (s.kicks >= MAX_KICKS || now >= s.gameUntil) {
            return { ...s, ball: null, kicks: 0, mode: 'idle', since: now, until: now + pause(rng) };
        }
        // Мяч, который пролетает мимо, не пинаем: ждём, пока вернётся.
        if (Math.abs(ball.vx) < 260) {
            return {
                ...s,
                facing: toBall,
                mode: 'kick',
                since: now,
                kicks: s.kicks + 1,
                ball: { ...ball, vx: toBall * between(rng, 260, 460), vy: between(rng, 180, 420) },
            };
        }
    }
    // Бежит так, чтобы мяч оказался перед ногой, а не под ним.
    const stand = ballCenter - toBall * reach * 0.8 - area.size / 2;
    const moved = moveTo(s, clamp(stand, 0, maxX(area)), CHASE_SPEED, sec).state;
    return { ...moved, facing: Math.abs(gap) > 4 ? toBall : moved.facing };
}
/** Один кадр: dt — сколько прошло с прошлого кадра. */
export function step(s, dt, now, area, rng, ctx) {
    const sec = Math.min(dt, 100) / 1000;
    let n = { ...s };
    if (n.ball) {
        n.ball = stepBall(n.ball, sec, area);
    }
    if (n.mark && now >= n.markUntil) {
        n.mark = null;
    }
    switch (n.mode) {
        case 'drag':
        case 'hidden':
            break;
        case 'jump':
        case 'air': {
            n.vy -= GRAVITY * sec;
            n.y += n.vy * sec;
            n.x += n.vx * sec;
            const max = maxX(area);
            if (n.x < 0 || n.x > max) {
                n.x = clamp(n.x, 0, max);
                n.vx = -n.vx * WALL_BOUNCE;
            }
            if (n.y <= 0) {
                const hard = n.mode === 'air' && Math.hypot(n.vx, n.vy) > DIZZY_SPEED;
                n = {
                    ...n,
                    y: 0,
                    vx: 0,
                    vy: 0,
                    landed: now,
                    since: now,
                    mode: hard ? 'dizzy' : 'idle',
                    until: now + (hard ? DIZZY_MS : pause(rng)),
                };
            }
            break;
        }
        case 'walk':
        case 'run':
        case 'leave': {
            const speed = n.mode === 'walk' ? WALK_SPEED : RUN_SPEED;
            const { state, arrived } = moveTo(n, n.target, speed, sec);
            n = state;
            if (arrived) {
                n =
                    n.mode === 'leave'
                        ? { ...n, mode: 'hidden', ball: null }
                        : { ...n, mode: 'idle', since: now, until: now + pause(rng) };
            }
            break;
        }
        case 'chase':
            n = chase(n, now, area, rng, sec);
            break;
        case 'kick':
            if (now - n.since >= KICK_MS) {
                n = { ...n, mode: 'chase', since: now };
            }
            break;
        case 'yawn':
            if (now >= n.until) {
                n = { ...n, mode: 'sleep', since: now, until: now + between(rng, 60_000, 120_000) };
            }
            break;
        case 'sleep':
            if (now >= n.until) {
                n = { ...n, mode: 'idle', since: now, until: now + pause(rng), lastActive: now };
            }
            break;
        default:
            if (now >= n.until) {
                n = next(n, now, area, rng, ctx);
            }
    }
    if (n.mode !== 'leave' && n.mode !== 'hidden') {
        n.x = clamp(n.x, 0, maxX(area));
    }
    return n;
}
/** Клик по маскоту. Возвращает новое состояние и то, как маскот на клик ответил. */
export function poke(s, now, area, calm = false) {
    if (s.mode === 'hidden' || s.mode === 'leave') {
        return { state: appear(s, now, area), reaction: 'appear' };
    }
    if (s.mode === 'drag' || s.mode === 'air') {
        return { state: s, reaction: 'none' };
    }
    const clicks = [...s.clicks.filter((t) => now - t < SPAM_WINDOW_MS), now];
    const base = { ...s, clicks, lastActive: now, since: now, mark: null };
    if (s.mode === 'sleep' || s.mode === 'yawn') {
        return {
            state: calm
                ? { ...base, mode: 'wave', until: now + WAVE_MS }
                : { ...base, mode: 'jump', vx: 0, vy: JUMP_SPEED * 0.6 },
            reaction: 'wake',
        };
    }
    if (clicks.length >= SPAM_CLICKS && !calm) {
        const max = maxX(area);
        const target = s.x < max / 2 ? max : 0;
        return {
            state: { ...base, clicks: [], mode: 'run', target, y: 0, vx: 0, vy: 0 },
            reaction: 'angry',
        };
    }
    if (calm) {
        return { state: { ...base, mode: 'wave', until: now + WAVE_MS }, reaction: 'hop' };
    }
    if (s.y > 0) {
        return { state: { ...s, clicks, lastActive: now }, reaction: 'hop' };
    }
    return { state: { ...base, mode: 'jump', vx: 0, vy: JUMP_SPEED }, reaction: 'hop' };
}
export function grab(s, now) {
    return { ...s, mode: 'drag', vx: 0, vy: 0, since: now, lastActive: now, mark: null };
}
/** Перетаскивание: x и высота над землёй в пределах полосы, vx — скорость руки (качает тело). */
export function dragTo(s, x, y, area, vx = 0) {
    return { ...s, x: clamp(x, 0, maxX(area)), y: Math.max(0, y), vx };
}
/** Отпустили: летит с той скоростью, с которой его бросили (vy вверх — плюс). */
export function drop(s, now, rng, vx = 0, vy = 0) {
    const speed = Math.hypot(vx, vy);
    const k = speed > MAX_THROW ? MAX_THROW / speed : 1;
    if (s.y > 0 || speed > 60) {
        return { ...s, mode: 'air', vx: vx * k, vy: vy * k, since: now, lastActive: now };
    }
    return {
        ...s,
        mode: 'idle',
        vx: 0,
        vy: 0,
        since: now,
        until: now + pause(rng),
        landed: now,
        lastActive: now,
    };
}
const PETTABLE = [
    'idle',
    'walk',
    'wave',
    'look',
    'sit',
    'read',
    'notes',
    'coffee',
    'dance',
    'pet',
    'dizzy',
];
/** Погладили курсором: жмурится, пока гладят. */
export function pet(s, now) {
    if (!PETTABLE.includes(s.mode)) {
        return s;
    }
    return {
        ...s,
        mode: 'pet',
        since: s.mode === 'pet' ? s.since : now,
        until: now + PET_MS,
        lastActive: now,
        mark: null,
    };
}
/** Курсор водят туда-сюда над маскотом: это поглаживание. */
export function rub(r, x, now) {
    if (!r) {
        return { rub: { lastX: x, dir: 0, turns: [] }, petting: false };
    }
    const dx = x - r.lastX;
    if (Math.abs(dx) < RUB_STEP_PX) {
        return { rub: r, petting: false };
    }
    const dir = Math.sign(dx);
    const turns = r.turns.filter((t) => now - t < RUB_WINDOW_MS);
    if (r.dir !== 0 && dir !== r.dir) {
        turns.push(now);
    }
    return { rub: { lastX: x, dir, turns }, petting: turns.length >= RUB_TURNS };
}
/** Пнули мяч мимо маскота: он бросает дела и бежит играть. */
export function kickBall(s, dir, now, rng) {
    if (!s.ball) {
        return s;
    }
    const ball = { ...s.ball, vx: dir * between(rng, 380, 560), vy: between(rng, 260, 420) };
    const game = {
        gameUntil: Math.max(s.gameUntil, now + 10_000),
        kicks: Math.min(s.kicks, MAX_KICKS - 3),
    };
    if (busy(s) || s.mode === 'sleep' || s.mode === 'yawn') {
        return { ...s, ball, ...game };
    }
    const playing = s.mode === 'chase' || s.mode === 'kick';
    return {
        ...s,
        ...game,
        ball,
        mode: playing ? s.mode : 'chase',
        since: playing ? s.since : now,
        lastActive: now,
        mark: null,
    };
}
/** Занятие из меню. */
export function startActivity(s, what, now, area, rng) {
    if (busy(s)) {
        return s;
    }
    const active = { ...s, lastActive: now };
    if (what === 'sleep') {
        return begin(active, 'yawn', now, area, rng);
    }
    return begin(active, what, now, area, rng);
}
/** Пока открыто меню, стоит и ждёт. */
export function hold(s, now) {
    if (busy(s) || s.mode === 'sleep') {
        return s;
    }
    return {
        ...s,
        mode: 'idle',
        since: now,
        until: Number.POSITIVE_INFINITY,
        lastActive: now,
        vx: 0,
    };
}
export function release(s, now) {
    return s.mode === 'idle' && s.until === Number.POSITIVE_INFINITY ? { ...s, until: now + 600 } : s;
}
/** Событие приложения: кто-то вошёл, реакция, запись и т. д. Спрятанный маскот их не замечает. */
export function react(s, event, now, calm = false) {
    if (s.mode === 'hidden' || s.mode === 'leave') {
        return s;
    }
    const free = !busy(s);
    const wave = {
        ...s,
        mode: 'wave',
        since: now,
        until: now + WAVE_MS,
        lastActive: now,
        mark: null,
    };
    const hop = (k) => calm ? wave : { ...s, mode: 'jump', since: now, vx: 0, vy: JUMP_SPEED * k, lastActive: now };
    switch (event.type) {
        case 'join':
        case 'leave':
        case 'ended':
            return free ? wave : s;
        case 'reaction':
        case 'copied':
            return free ? hop(0.8) : s;
        case 'created':
            return free ? hop(1.15) : s;
        case 'chat':
            return s.mode === 'sleep' ? s : { ...s, mark: '!', markUntil: now + CHAT_MARK_MS };
        case 'recording':
            if (event.on) {
                return free
                    ? { ...s, mode: 'notes', since: now, until: now + RECORDING_NOTES_MS, lastActive: now }
                    : s;
            }
            return s.mode === 'notes' ? { ...s, mode: 'idle', since: now, until: now + 1200 } : s;
        case 'lost':
            return free
                ? {
                    ...s,
                    mode: 'look',
                    since: now,
                    until: now + LOOK_MS + 1500,
                    mark: '?',
                    markUntil: now + LOOK_MS + 1500,
                    lastActive: now,
                }
                : s;
        case 'error':
            return free ? { ...s, mode: 'dizzy', since: now, until: now + DIZZY_MS, lastActive: now } : s;
    }
}
/** Убежать за правый край и спрятаться (мяч уносит с собой). */
export function leave(s, area) {
    return { ...s, mode: 'leave', target: area.width + 8, y: 0, vx: 0, vy: 0, mark: null };
}
export function appear(s, now, area) {
    return {
        ...s,
        x: maxX(area),
        y: 0,
        vx: 0,
        vy: 0,
        facing: -1,
        mode: 'wave',
        since: now,
        until: now + WAVE_MS,
        lastActive: now,
        clicks: [],
        ball: null,
    };
}
const TAU = Math.PI * 2;
const BLINK_EVERY_MS = 4200;
const BLINK_MS = 160;
const SQUASH_MS = 180;
const HAPPY_AFTER_LANDING_MS = 700;
function osc(t, period, phase = 0) {
    return Math.sin((TAU * t) / period + phase);
}
/** Поза в момент now. look — куда смотреть, если занятие не решает за глаза. */
export function rig(s, now, look) {
    const t = (now - s.since) / 1000;
    const clock = now / 1000;
    const breath = osc(clock, 2.6);
    const blinkAt = now % BLINK_EVERY_MS;
    const r = {
        lift: 0,
        sx: 1 - 0.01 * breath,
        sy: 1 + 0.018 * breath,
        tilt: 0,
        armL: 10 + 3 * osc(clock, 2.2),
        armR: 10 + 3 * osc(clock, 2.2, 1),
        legL: 0,
        legR: 0,
        sit: 0,
        open: blinkAt < BLINK_MS ? Math.max(0.08, Math.abs(1 - (2 * blinkAt) / BLINK_MS)) : 1,
        lookX: look[0],
        lookY: look[1],
        eyes: 'open',
        mouth: 'none',
        blush: false,
        prop: 'none',
        act: 0,
    };
    const sitDown = () => {
        r.sit = 1;
        r.legL = 80;
        r.legR = 80;
    };
    switch (s.mode) {
        case 'idle':
        case 'hidden': {
            const ago = now - s.landed;
            if (ago < SQUASH_MS) {
                const k = 1 - ago / SQUASH_MS;
                r.sy = 1 - 0.14 * k;
                r.sx = 1 + 0.12 * k;
            }
            if (ago < HAPPY_AFTER_LANDING_MS) {
                r.eyes = 'happy';
                r.mouth = 'smile';
            }
            break;
        }
        case 'walk': {
            const p = osc(t, 0.52);
            r.legL = 22 * p;
            r.legR = -22 * p;
            r.armL = 12 + 14 * p;
            r.armR = 12 - 14 * p;
            r.lift = 1.8 * Math.abs(p);
            r.tilt = 3;
            r.lookX = 0.6;
            r.lookY = 0;
            break;
        }
        case 'run':
        case 'leave':
        case 'chase': {
            const p = osc(t, 0.3);
            r.legL = 34 * p;
            r.legR = -34 * p;
            r.armL = 35 + 25 * p;
            r.armR = 35 - 25 * p;
            r.lift = 3 * Math.abs(p);
            r.tilt = 9;
            r.lookX = 0.8;
            r.lookY = s.mode === 'chase' ? 0.6 : 0;
            break;
        }
        case 'kick':
            r.legR = 70;
            r.legL = -12;
            r.armL = 55;
            r.armR = 35;
            r.tilt = -6;
            r.eyes = 'happy';
            r.mouth = 'smile';
            break;
        case 'jump': {
            const up = s.vy > 0;
            r.sy = up ? 1.08 : 1.02;
            r.sx = up ? 0.93 : 0.98;
            r.armL = 150;
            r.armR = 150;
            r.legL = up ? 30 : 6;
            r.legR = up ? 30 : -6;
            r.eyes = 'happy';
            r.mouth = 'smile';
            break;
        }
        case 'air': {
            const flail = osc(clock, 0.18);
            r.armL = 150 + 25 * flail;
            r.armR = 150 - 25 * flail;
            r.legL = 20 * osc(clock, 0.22);
            r.legR = -r.legL;
            r.tilt = clamp(s.vx / 30, -35, 35);
            r.eyes = 'wide';
            r.mouth = 'o';
            break;
        }
        case 'drag': {
            const fresh = t < 0.5;
            r.armL = 165;
            r.armR = 165;
            r.legL = 18 * osc(clock, 0.26);
            r.legR = -r.legL;
            r.tilt = clamp(-s.vx / 40, -25, 25);
            r.eyes = fresh ? 'wide' : 'happy';
            r.mouth = fresh ? 'o' : 'smile';
            r.lookX = 0;
            r.lookY = 0;
            break;
        }
        case 'wave':
            r.armR = 150 + 22 * osc(t, 0.4);
            r.armL = 12;
            r.tilt = 3 * osc(t, 0.8);
            r.eyes = 'happy';
            r.mouth = 'smile';
            break;
        case 'dizzy':
            r.tilt = 10 * osc(t, 0.9);
            r.armL = 40 + 10 * osc(t, 0.45);
            r.armR = 40 - 10 * osc(t, 0.45);
            r.legL = 8 * osc(t, 0.9);
            r.legR = -r.legL;
            r.eyes = 'dizzy';
            r.mouth = 'o';
            break;
        case 'pet':
            r.tilt = 5 * osc(t, 0.3);
            r.sy = 0.95;
            r.sx = 1.04;
            r.armL = 30 + 8 * osc(t, 0.3);
            r.armR = 30 - 8 * osc(t, 0.3);
            r.eyes = 'happy';
            r.mouth = 'smile';
            r.blush = true;
            break;
        case 'look': {
            const side = osc(t, 2.4);
            r.lookX = side > 0 ? 1 : -1;
            r.lookY = -0.4;
            r.tilt = 6 * side;
            r.armR = 160 + 6 * osc(t, 0.25);
            break;
        }
        case 'dance': {
            const beat = osc(t, 0.6);
            r.lift = 4 * Math.abs(beat);
            r.tilt = 9 * osc(t, 1.2);
            r.armL = 140 + 25 * beat;
            r.armR = 140 - 25 * beat;
            r.legL = 15 * beat;
            r.legR = -15 * beat;
            r.eyes = 'happy';
            r.mouth = 'smile';
            break;
        }
        case 'sit':
            sitDown();
            r.legL = 78 + 12 * osc(t, 1.4);
            r.legR = 78 + 12 * osc(t, 1.4, Math.PI);
            r.armL = 14;
            r.armR = 14;
            break;
        case 'read': {
            sitDown();
            r.armL = -45;
            r.armR = -45;
            r.prop = 'book';
            r.lookX = 0;
            r.lookY = 0.9;
            const cycle = t % 3.4;
            r.act = cycle > 2.8 ? (cycle - 2.8) / 0.6 : 0;
            r.armR = -45 + 20 * Math.sin(Math.PI * r.act);
            break;
        }
        case 'notes':
            sitDown();
            r.armL = -45;
            r.armR = -45 + 4 * osc(clock, 0.12);
            r.prop = 'notes';
            r.lookX = 0;
            r.lookY = 0.9;
            r.act = (t % 8) / 8;
            break;
        case 'coffee': {
            const cycle = t % 3.6;
            const sip = cycle > 2.2 ? Math.sin((Math.PI * (cycle - 2.2)) / 1.4) : 0;
            r.armR = -20 - 85 * sip;
            r.armL = 12;
            r.prop = 'mug';
            r.act = sip;
            if (sip > 0.6) {
                r.eyes = 'closed';
            }
            break;
        }
        case 'yawn': {
            const k = Math.min(1, t / 0.6);
            r.armL = 10 + 150 * k;
            r.armR = 10 + 150 * k;
            r.sy = 1 + 0.08 * k;
            r.sx = 1 - 0.05 * k;
            r.eyes = 'closed';
            r.mouth = 'yawn';
            break;
        }
        case 'sleep': {
            sitDown();
            const b = osc(t, 3.2);
            r.armL = 6;
            r.armR = 6;
            r.sy = 1 + 0.035 * b;
            r.sx = 1 - 0.02 * b;
            r.tilt = 7 + 1.5 * b;
            r.eyes = 'closed';
            r.lookX = 0;
            r.lookY = 0;
            break;
        }
    }
    return r;
}
