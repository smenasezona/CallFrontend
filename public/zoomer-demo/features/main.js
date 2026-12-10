// Точка входа фич Шмяка: модули ставят свои обёртки до того, как пользователь войдёт в комнату.
import { $, h, wrap } from './core.js';
import { enterMascot } from './mascot.js';
import { combo, enterStickers, installStickers, spam } from './stickers.js';
import { install as installVibe } from './vibe.js';

installVibe();
installStickers();

wrap('enterRoom', () => {
  enterStickers();
  enterMascot();
  mountStickerCard();
});

function mountStickerCard() {
  const card = h(`<div class="card" id="sh-fun-stickers">
    <h3>Стикеры в невесомости <span class="badge live">live</span></h3>
    <p>На глобусе стикеры притягиваются к планете, в «Сетке» — слабая гравитация станции. Три одинаковых, столкнувшихся за 2 секунды, сливаются в один большой.</p>
    <div class="sh-row"><button class="btn" data-spam>Спам 5 ботов × 30 с</button><button class="btn" data-combo>Комбо</button></div>
    <div class="hint" data-fps></div></div>`);
  card.querySelector('[data-combo]').onclick = combo;
  card.querySelector('[data-spam]').onclick = (e) => {
    e.currentTarget.disabled = true;
    spam((fps) => {
      card.querySelector('[data-fps]').textContent = fps === null ? '' : `Кадров в секунду: ${fps}`;
      if (fps === null) card.querySelector('[data-spam]').disabled = false;
    });
  };
  $('#tab-fun').prepend(card);
}
