// Физика стикеров на matter.js (спека 6.3) в космосе. Два режима:
//  - «планета» (вид «Глобус»): гравитации вниз нет, стикеры притягиваются к глобусу, отскакивают
//    от него и от краёв сцены и медленно оседают на орбите;
//  - «станция» (вид «Сетка»): слабая гравитация вниз, плитки — препятствия.
// Стикер, вылетевший изнутри препятствия (своей плитки или планеты), — «призрак», пока не выйдет.
// Брошенный в цель летит по рассчитанной дуге и в момент прилёта прилипает на STICK_MS.
// Три одинаковых, коснувшихся друг друга за 2 с, сливаются в один ×1.6 (как в Suika).

export const MAX_BODIES = 60;
export const STEP_MS = 1000 / 60;
export const STICK_MS = 1200;
const COMBO_MS = 2000;
const COMBO_SCALE = 1.6;
const WALL = 200;
const STATION_G = 0.25; // доля земной гравитации matter
const PLANET_PULL = 5200; // px³/шаг²: ускорение = PULL / r²
const MAX_PULL = 0.3;

const CAT_STICKER = 1;
const CAT_WALL = 2;
const CAT_OBSTACLE = 4;

let loading;
/** matter.js грузится только когда нужен (около 80 КБ). */
export function loadMatter() {
  loading ??= new Promise((resolve, reject) => {
    if (window.Matter) return resolve(window.Matter);
    const s = document.createElement('script');
    s.src = 'assets/vendor/matter.min.js';
    s.onload = () => resolve(window.Matter);
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return loading;
}

/** Скорость (px за шаг 1/60 с), с которой тело из from долетит в to за steps шагов без помех. */
export function aim(from, to, steps, gravityPerStep = 0) {
  return { vx: (to.x - from.x) / steps, vy: (to.y - from.y) / steps - 0.5 * gravityPerStep * steps };
}

const overlapsRect = (b, r) => b.max.x > r.x && b.min.x < r.x + r.width && b.max.y > r.y && b.min.y < r.y + r.height;
const overlapsCircle = (b, c) => {
  const x = Math.max(b.min.x, Math.min(c.x, b.max.x));
  const y = Math.max(b.min.y, Math.min(c.y, b.max.y));
  return (x - c.x) ** 2 + (y - c.y) ** 2 < c.r ** 2;
};

export class StickerWorld {
  constructor(M, width, height) {
    this.M = M;
    this.engine = M.Engine.create();
    this.engine.gravity.y = 0;
    this.walls = [];
    this.obstacles = [];
    this.shapes = []; // {rect} | {circle}
    this.planet = null;
    this.bodies = new Map();
    this.meta = new Map();
    this.contacts = new Map();
    this.touched = new Set();
    this.next = 1;
    this.clock = 0;
    this.resize(width, height);
    M.Events.on(this.engine, 'collisionStart', (e) => e.pairs.forEach((p) => this.contact(p)));
  }

  get size() { return this.bodies.size; }
  get gravityPerStep() { return this.planet ? 0 : this.engine.gravity.y * this.engine.gravity.scale * STEP_MS ** 2; }

  resize(width, height) {
    const { Bodies, Composite } = this.M;
    Composite.remove(this.engine.world, this.walls);
    const opt = { isStatic: true, restitution: 0.9, collisionFilter: { category: CAT_WALL, mask: CAT_STICKER } };
    this.walls = [
      Bodies.rectangle(width / 2, height + WALL / 2, width + WALL * 2, WALL, opt),
      Bodies.rectangle(width / 2, -WALL / 2, width + WALL * 2, WALL, opt),
      Bodies.rectangle(-WALL / 2, height / 2, WALL, height + WALL * 2, opt),
      Bodies.rectangle(width + WALL / 2, height / 2, WALL, height + WALL * 2, opt),
    ];
    Composite.add(this.engine.world, this.walls);
  }

  /** Вид «Глобус»: планета в центре — притягивает и отталкивает. */
  setPlanet(circle) {
    this.setObstacles([]);
    this.planet = circle;
    this.engine.gravity.y = 0;
    if (circle) {
      const body = this.M.Bodies.circle(circle.x, circle.y, circle.r, {
        isStatic: true, restitution: 0.7, friction: 0.05,
        collisionFilter: { category: CAT_OBSTACLE, mask: CAT_STICKER },
      });
      this.obstacles = [body];
      this.shapes = [{ circle }];
      this.M.Composite.add(this.engine.world, body);
    }
  }

  /** Вид «Сетка»: плитки — препятствия, слабая гравитация станции. */
  setTiles(rects) {
    this.planet = null;
    this.engine.gravity.y = STATION_G;
    this.setObstacles(rects);
  }

  setObstacles(rects) {
    const { Bodies, Composite } = this.M;
    Composite.remove(this.engine.world, this.obstacles);
    this.obstacles = rects.map((r) => Bodies.rectangle(r.x + r.width / 2, r.y + r.height / 2, r.width, r.height, {
      isStatic: true, chamfer: { radius: 10 }, restitution: 0.5,
      collisionFilter: { category: CAT_OBSTACLE, mask: CAT_STICKER },
    }));
    this.shapes = rects.map((rect) => ({ rect }));
    Composite.add(this.engine.world, this.obstacles);
  }

  spawn(o) {
    const { Bodies, Body, Composite } = this.M;
    const key = this.next++;
    const frictionAir = o.arriveMs === undefined ? 0.004 : 0;
    const opts = { restitution: 0.8, friction: 0.05, frictionAir };
    const body = o.shape === 'wide'
      ? Bodies.rectangle(o.x, o.y, o.size, o.size * 0.46, { ...opts, chamfer: { radius: o.size * 0.18 } })
      : Bodies.circle(o.x, o.y, o.size / 2, opts);
    Body.setVelocity(body, { x: o.vx, y: o.vy });
    Body.setAngularVelocity(body, o.spin || 0);
    body.plugin = { key };
    const meta = {
      key, sticker: o.sticker, shape: o.shape, size: o.size, merged: !!o.merged,
      born: o.now, dies: o.now + o.lifeMs, ghost: !!o.ghost,
      arriveAt: o.arriveMs === undefined ? undefined : o.now + o.arriveMs,
    };
    this.bodies.set(key, body);
    this.meta.set(key, meta);
    this.mask(meta);
    Composite.add(this.engine.world, body);
    return this.view(key);
  }

  remove(key) {
    const body = this.bodies.get(key);
    if (!body) return;
    this.M.Composite.remove(this.engine.world, body);
    this.bodies.delete(key);
    this.meta.delete(key);
    this.contacts.delete(key);
    this.contacts.forEach((edges) => edges.delete(key));
    this.touched.delete(key);
  }

  overflow(limit = MAX_BODIES) {
    const extra = this.bodies.size - limit + 1;
    if (extra <= 0) return [];
    return [...this.meta.values()].sort((a, b) => a.born - b.born).slice(0, extra).map((m) => m.key);
  }

  step(dt, now) {
    const { Body, Engine } = this.M;
    this.clock = now;
    const hits = [];
    for (const m of this.meta.values()) {
      const body = this.bodies.get(m.key);
      if (m.arriveAt !== undefined && now >= m.arriveAt) {
        m.arriveAt = undefined;
        m.stuckUntil = now + STICK_MS;
        Body.setStatic(body, true);
        hits.push(m.key);
      } else if (m.stuckUntil !== undefined && now >= m.stuckUntil) {
        m.stuckUntil = undefined;
        Body.setStatic(body, false);
        body.frictionAir = 0.004;
        Body.setVelocity(body, { x: 0, y: -1 });
      }
      const flying = m.arriveAt !== undefined || m.stuckUntil !== undefined;
      if (m.ghost && !flying && !this.shapes.some((s) => (s.rect ? overlapsRect(body.bounds, s.rect) : overlapsCircle(body.bounds, s.circle)))) {
        m.ghost = false;
        this.mask(m);
      }
      // Притяжение планеты: сила в matter — масса × ускорение / dt², ускорение в px за шаг².
      if (this.planet && !body.isStatic && !flying) {
        const dx = this.planet.x - body.position.x;
        const dy = this.planet.y - body.position.y;
        const r2 = Math.max(dx * dx + dy * dy, 1);
        const a = Math.min(MAX_PULL, PLANET_PULL / r2);
        const k = (body.mass * a) / (STEP_MS * STEP_MS) / Math.sqrt(r2);
        Body.applyForce(body, body.position, { x: dx * k, y: dy * k });
      }
    }
    Engine.update(this.engine, Math.min(dt, STEP_MS * 2));
    const removed = [];
    for (const m of this.meta.values()) if (now >= m.dies) removed.push(m.key);
    removed.forEach((k) => this.remove(k));
    return { removed, merged: this.combos(now, removed), hits };
  }

  view(key) {
    const body = this.bodies.get(key);
    const m = this.meta.get(key);
    return body && m ? { ...m, x: body.position.x, y: body.position.y, angle: body.angle } : null;
  }

  forEach(fn) {
    for (const [key, body] of this.bodies) fn(key, body.position.x, body.position.y, body.angle, this.meta.get(key).dies);
  }

  clear() { [...this.bodies.keys()].forEach((k) => this.remove(k)); }

  mask(m) {
    const body = this.bodies.get(m.key);
    if (!body) return;
    body.collisionFilter.category = CAT_STICKER;
    body.collisionFilter.mask = CAT_STICKER | CAT_WALL | (m.ghost ? 0 : CAT_OBSTACLE);
  }

  contact(pair) {
    const a = pair.bodyA.plugin?.key;
    const b = pair.bodyB.plugin?.key;
    if (a === undefined || b === undefined) return;
    const ma = this.meta.get(a);
    const mb = this.meta.get(b);
    if (!ma || !mb || ma.merged || mb.merged || ma.sticker !== mb.sticker) return;
    const link = (x, y) => {
      if (!this.contacts.has(x)) this.contacts.set(x, new Map());
      this.contacts.get(x).set(y, this.clock);
    };
    link(a, b);
    link(b, a);
    this.touched.add(a);
    this.touched.add(b);
  }

  combos(now, removed) {
    const merged = [];
    for (const start of this.touched) {
      if (!this.meta.has(start)) continue;
      const group = findCombo(start, this.contacts, now);
      if (!group) continue;
      const parts = group.map((k) => this.view(k));
      const first = parts[0];
      const x = parts.reduce((s, p) => s + p.x, 0) / parts.length;
      const y = parts.reduce((s, p) => s + p.y, 0) / parts.length;
      group.forEach((k) => this.remove(k));
      removed.push(...group);
      merged.push(this.spawn({
        sticker: first.sticker, shape: first.shape, size: first.size * COMBO_SCALE, x, y,
        vx: 0, vy: 0, spin: 0, now, lifeMs: Math.max(...parts.map((p) => p.dies)) - now + 1500, merged: true,
      }));
    }
    this.touched.clear();
    return merged;
  }
}

/** Группа для слияния: обход касаний одинаковых стикеров не старше windowMs. */
export function findCombo(start, contacts, now, windowMs = COMBO_MS, need = 3) {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length && seen.size < need) {
    const key = queue.shift();
    for (const [other, at] of contacts.get(key) || []) {
      if (!seen.has(other) && now - at <= windowMs) {
        seen.add(other);
        queue.push(other);
        if (seen.size >= need) break;
      }
    }
  }
  return seen.size >= need ? [...seen].slice(0, need) : null;
}
