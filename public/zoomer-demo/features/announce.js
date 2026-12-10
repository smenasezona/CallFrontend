// Объявления комнаты: вайб-чек, анонимки, квесты, итоги игр. Плашка над строкой «сейчас говорит».

import { $, h } from './core.js';

const SAY_MS = 2600;
let node = null;
let timer = 0;

export function say(text, ms = SAY_MS) {
  if (!node) {
    node = h('<div class="sh-say" role="status" aria-live="polite" hidden></div>');
    $('#stage').appendChild(node);
  }
  node.textContent = text;
  node.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (node.hidden = true), ms);
}

/** Откуда в сцене приходят объявления: верх по центру. */
export function stageAnchor() {
  const st = $('#stage').getBoundingClientRect();
  return { x: st.width / 2, y: 40 };
}
