// Точка входа фич Шмяка: модули ставят свои обёртки до того, как пользователь войдёт в комнату.
import { $, h, wrap } from './core.js';
import { installAnon, mountAnon } from './anon.js';
import { enterAttention, installAttention, mountBingo, startBet, startPulse } from './attention.js';
import { enterGames, installGames, lateArrival, playGame } from './games.js';
import { installRecap } from './recap.js';
import { enterHuh, installHuh } from './huh.js';
import { enterMascot } from './mascot.js';
import { installMeeting } from './meeting.js';
import { enterOffrecord } from './offrecord.js';
import { enterQuests, installQuests } from './quests.js';
import { combo, enterStickers, installStickers, spam } from './stickers.js';
import { checkMe, enterThrows, installThrows, rollCall, stormDemo } from './throws.js';
import { install as installVibe } from './vibe.js';
import { enterXP, installXP } from './xp.js';

installVibe();
installStickers();
installThrows();
installMeeting();
installHuh();
installAnon();
installXP();
installQuests();
installGames();
installAttention();
installRecap();

wrap('enterRoom', () => {
  enterStickers();
  enterMascot();
  enterThrows();
  enterHuh();
  enterOffrecord();
  enterXP();
  enterQuests();
  enterGames();
  enterAttention();
  mountStickerCard();
  mountThrowCard();
  mountAnon();
  mountGamesCard();
  mountBingo();
});

function mountGamesCard() {
  const card = h(`<div class="card" id="sh-fun-games">
    <h3>Мини-игры и внимание <span class="badge live">live</span></h3>
    <p>Пока ждём опоздавшего — тотализатор и игры в лобби. Ставка на пункт повестки и пульс-опрос включаются сами, но их можно запустить и вручную.</p>
    <div class="sh-row"><button class="btn" data-g="duel">Реакция-дуэль</button><button class="btn" data-g="quiz">Чья цитата?</button></div>
    <div class="sh-row"><button class="btn" data-bet>Ставка</button><button class="btn" data-pulse>Пульс-опрос</button><button class="btn" data-late>Кирилл заходит</button></div>
  </div>`);
  card.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => playGame(b.dataset.g)));
  card.querySelector('[data-bet]').onclick = startBet;
  card.querySelector('[data-pulse]').onclick = startPulse;
  card.querySelector('[data-late]').onclick = lateArrival;
  $('#tab-fun').prepend(card);
}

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

function mountThrowCard() {
  const card = h(`<div class="card" id="sh-fun-throws">
    <h3>Метеориты и «Отбей!» <span class="badge live">live</span></h3>
    <p>Метеорит летит 3 секунды — это мягкая проверка «ты тут?». Отбей кликом или Space; в последние полсекунды — парирование, рикошет в бросившего. Не отбил — кратер, пока сам не протрёшь.</p>
    <div class="sh-row"><button class="btn" data-me>Метеорит в меня</button><button class="btn" data-roll>Перекличка</button><button class="btn" data-storm>Метеоритный дождь</button></div></div>`);
  card.querySelector('[data-me]').onclick = checkMe;
  card.querySelector('[data-roll]').onclick = rollCall;
  card.querySelector('[data-storm]').onclick = stormDemo;
  $('#tab-fun').prepend(card);
}
