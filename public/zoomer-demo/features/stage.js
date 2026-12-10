// Геометрия сцены: где на экране участник (маркер на глобусе или плитка в сетке), откуда
// вылетают стикеры и снаряды, где планета. Координаты — от левого верхнего угла #stage.

import { $ } from './core.js';

export const stage = () => $('#stage');
export const gridView = () => !$('#grid').classList.contains('hidden');

export function rel(el) {
  const s = stage().getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (!r.width || r.bottom < s.top || r.top > s.bottom) return null;
  return { x: r.left - s.left, y: r.top - s.top, width: r.width, height: r.height };
}
export const center = (r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

/** Где на экране участник: его маркер на глобусе или плитка в сетке. */
export function spotOf(id) {
  const el = gridView() ? $(`.tile[data-id="${id}"]`) : $(`.marker[data-id="${id}"] .bubble`);
  return el && el.offsetParent !== null ? rel(el) : null;
}

/** Откуда вылетает стикер: снизу сцены, под человеком, — не из глобуса. */
export function launchPad(id) {
  const spot = spotOf(id);
  const w = stage().clientWidth;
  const x = spot ? center(spot).x : w / 2;
  return { x: Math.max(40, Math.min(w - 40, x)), y: stage().clientHeight - 36 };
}

/** Круг планеты на экране: проекция шара радиуса 100 из камеры globe.gl. */
export function planetCircle() {
  const el = stage();
  const w = el.clientWidth;
  const hgt = el.clientHeight;
  if (typeof globe === 'undefined' || !globe) return { x: w / 2, y: hgt / 2, r: Math.min(w, hgt) * 0.3 };
  const alt = globe.pointOfView().altitude;
  const fov = (globe.camera().fov * Math.PI) / 180;
  const d = 100 * (1 + alt);
  const r = (hgt / 2) * (100 / Math.sqrt(d * d - 100 * 100)) / Math.tan(fov / 2);
  return { x: w / 2, y: hgt / 2, r };
}

let held = 0;
/** Пока целишься или тащишь снаряд, глобус не крутится: в движущийся маркер не попасть. */
export function holdGlobe(on) {
  if (typeof globe === 'undefined' || !globe) return;
  held = Math.max(0, held + (on ? 1 : -1));
  globe.controls().autoRotate = held === 0 && !$('#profile:not(.hidden)');
}
