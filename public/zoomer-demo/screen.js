/* =====================================================================
   Интерактивный экран (мок).
   - Демонстрация — обычное видео: стримить можно что угодно (окно, весь экран, вкладку).
   - Слой поверх видео (курсоры, пинги, чернила, «не понял») рисуется у каждого зрителя
     в нормализованных координатах 0..1 — их и гоняем через LiveKit data channel.
   - Веб не умеет рисовать поверх чужих программ → стример видит метки в мини-окне
     поверх всех окон (Document Picture-in-Picture, Chrome/Edge).
   - Координат курсора стримера вне вкладки браузер не даёт → вместо авто-слежения
     у зрителя ручной зум/панорама видео.
   ===================================================================== */
(function () {
  const S = {
    mode: "viewer", tool: "pointer", lost: false,
    zoom: { s: 1, tx: 0, ty: 0 },
    me: { x: -1, y: -1 },
    streamer: { x: .5, y: .5, tx: .5, ty: .5 },
    bots: [], pings: [], running: false, timers: [], pipWin: null,
  };
  const R = {}; // ссылки на элементы (часть уезжает в окно PiP, где getElementById основного документа не работает)
  const CUR = ["#FF9D16", "#23BF6E", "#8A5BFF", "#E5544B"];
  const ME_COLOR = "#4D7FFF", ST_COLOR = "#212833";
  const MAX_ZOOM = 4;

  // мок-приложение, которое стримит Артём (в реале — любое окно, тут кабинет mymeet)
  const TARGETS = [
    { x: .88, y: .06, label: "Новая встреча" }, { x: .955, y: .155, label: "Экспорт" },
    { x: .06, y: .23, label: "Задачи" }, { x: .07, y: .4, label: "Настройки" },
    { x: .38, y: .06, label: "Поиск" }, { x: .95, y: .31, label: "⋯" }, { x: .6, y: .47, label: "Статус" },
  ];
  const APP = `
    <div class="app">
      <div class="a-side">
        <div class="a-logo">mymeet</div>
        <div class="a-nav on">Встречи</div><div class="a-nav">Задачи</div><div class="a-nav">Аналитика</div><div class="a-nav">Настройки</div>
      </div>
      <div class="a-main">
        <div class="a-top"><div class="a-search">Поиск по встречам</div><div class="a-btn">+ Новая встреча</div></div>
        <div class="a-title"><span>Встречи</span><span class="a-export" title="Экспорт">⤓</span></div>
        ${[["Синк по хакатону", "сегодня, 16:00", "Обрабатывается", "o"], ["Демо для клиента", "вчера", "Готово", "g"], ["1:1 с Катей", "8 дек", "Готово", "g"],
          ["Ретро спринта", "5 дек", "Ошибка", "r"], ["Планирование Q1", "3 дек", "Готово", "g"], ["Интервью дизайнера", "1 дек", "Готово", "g"]]
          .map(r => `<div class="a-row"><span>${r[0]}</span><span class="a-mut">${r[1]}</span><span class="a-chip ${r[3]}">${r[2]}</span><span class="a-more">⋯</span></div>`).join("")}
      </div>
    </div>`;
  const cursorSVG = c => `<svg viewBox="0 0 16 20" width="16" height="20"><path d="M1 1l13 7.5-6 1.5-3 6z" fill="${c}" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  const later = (fn, ms) => S.timers.push(setTimeout(fn, ms));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function build() {
    const root = document.getElementById("screen");
    root.innerHTML = `
      <div class="scr-bar">
        <div class="scr-who" data-r="who"></div>
        <div class="scr-tools" data-r="tools">
          <button data-tool="pointer" class="active">Курсор</button>
          <button data-tool="ping">Пинг «сюда»</button>
          <button data-tool="ink">Чернила</button>
          <span class="scr-sep"></span>
          <button data-r="lostBtn">Не понял, где это</button>
          <span class="scr-sep"></span>
          <button class="hidden" data-r="pipOpen">Показать мини-окно</button>
          <span class="zoom-ctl" data-r="zoomCtl"><button data-z="-">−</button><span data-r="zoomVal">100%</span><button data-z="+">+</button><button data-z="0">Сброс</button></span>
        </div>
        <div class="seg" data-r="modeSeg"><button data-m="viewer" class="active">Я зритель</button><button data-m="streamer">Я стример</button></div>
      </div>
      <div class="scr-area" data-r="area">
        <div class="desk hidden" data-r="desk">
          <div class="desk-label">Ваш экран · другое окно (например, Figma). Вкладка созвона скрыта — веб тут ничего не нарисует</div>
          <div class="desk-frame" data-r="deskFrame">${APP}<div class="layer" data-r="deskLayer"></div></div>
        </div>
        <div class="frame" data-r="frame">
          <div class="zoomer" data-r="zoomer">
            ${APP}
            <svg class="ink" data-r="ink" viewBox="0 0 1600 1000" preserveAspectRatio="none"></svg>
            <div class="layer" data-r="layer"></div>
          </div>
          <div class="edge" data-r="edge"></div>
          <div class="scr-toast hidden" data-r="toast"></div>
        </div>
        <div class="pip hidden" data-r="pip">
          <div class="pip-inner" data-r="pipInner">
            <div class="pip-head"><span class="live-dot"></span>mymeet · мини-окно<button class="btn" data-r="popBtn">Поверх всех окон</button><button class="pip-close" data-r="pipClose" title="Закрыть мини-окно">✕</button></div>
            <div class="pip-slot" data-r="pipSlot"></div>
            <div class="scr-help" data-r="help"></div>
          </div>
        </div>
      </div>
      <div class="scr-hint" data-r="hint"></div>`;
    root.querySelectorAll("[data-r]").forEach(n => R[n.dataset.r] = n);

    R.tools.querySelectorAll("[data-tool]").forEach(b => b.onclick = () => setTool(b.dataset.tool));
    R.modeSeg.querySelectorAll("button").forEach(b => b.onclick = () => setMode(b.dataset.m));
    R.lostBtn.onclick = () => {
      S.lost = !S.lost; R.lostBtn.classList.toggle("active", S.lost);
      if (!S.lost) return;
      toast("Артём видит в мини-окне, что вы потерялись");
      later(() => { if (S.lost && S.mode === "viewer") { streamerAnswer(); S.lost = false; R.lostBtn.classList.remove("active"); } }, 2600);
    };
    R.zoomCtl.querySelectorAll("button").forEach(b => b.onclick = () => {
      const z = b.dataset.z;
      if (z === "0") return setZoom(1, .5, .5);
      setZoom(S.zoom.s * (z === "+" ? 1.5 : 1 / 1.5), .5, .5);
    });
    R.popBtn.onclick = popOut;
    R.pipClose.onclick = () => { S.pipClosed = true; if (S.pipWin) S.pipWin.close(); syncPip(); };
    R.pipOpen.onclick = () => { S.pipClosed = false; syncPip(); };

    const z = R.zoomer, f = R.frame;
    let pan = null;
    z.addEventListener("pointermove", e => {
      const p = norm(e); S.me.x = p.x; S.me.y = p.y;
      if (drawing) addInk(p);
      if (pan) { const r = f.getBoundingClientRect(); S.zoom.tx = pan.tx + (e.clientX - pan.cx) / r.width; S.zoom.ty = pan.ty + (e.clientY - pan.cy) / r.height; clampZoom(); }
    });
    z.addEventListener("pointerleave", () => { S.me.x = -1; });
    z.addEventListener("pointerdown", e => {
      const p = norm(e);
      if (S.tool === "ping" || e.altKey) return addPing(p.x, p.y, S.mode === "streamer" ? "Вы" : "Вы", ME_COLOR);
      if (S.tool === "ink") { drawing = startInk(p, ME_COLOR); z.setPointerCapture(e.pointerId); return; }
      if (S.zoom.s > 1) { pan = { cx: e.clientX, cy: e.clientY, tx: S.zoom.tx, ty: S.zoom.ty }; z.setPointerCapture(e.pointerId); z.classList.add("panning"); }
    });
    z.addEventListener("pointerup", () => { if (drawing) { fadeInk(drawing); drawing = null; } pan = null; z.classList.remove("panning"); });
    f.addEventListener("wheel", e => {
      if (S.mode !== "viewer") return;
      e.preventDefault();
      const r = f.getBoundingClientRect();
      setZoom(S.zoom.s * Math.exp(-e.deltaY * 0.0025), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    }, { passive: false });

    // стример двигает мышью по своему «рабочему столу» — это и есть его курсор для всех
    R.deskFrame.addEventListener("pointermove", e => { const r = R.deskFrame.getBoundingClientRect(); S.streamer.tx = (e.clientX - r.left) / r.width; S.streamer.ty = (e.clientY - r.top) / r.height; });

    document.addEventListener("keydown", e => {
      if (!S.running || e.target.tagName === "INPUT") return;
      const t = { 1: "pointer", 2: "ping", 3: "ink" }[e.key]; if (t) setTool(t);
      if (e.key === "0") setZoom(1, .5, .5);
    });
    setMode("viewer");
  }
  let drawing = null;
  const norm = e => { const r = R.zoomer.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };

  /* ---------- zoom (у зрителя, локально, работает с любым контентом) ---------- */
  function setZoom(s, vx, vy) { // vx,vy — точка кадра (0..1), которая остаётся на месте
    const z = S.zoom, ns = clamp(s, 1, MAX_ZOOM);
    const px = (vx - z.tx) / z.s, py = (vy - z.ty) / z.s;
    z.s = ns; z.tx = vx - px * ns; z.ty = vy - py * ns; clampZoom();
  }
  function clampZoom() {
    const z = S.zoom; z.tx = clamp(z.tx, 1 - z.s, 0); z.ty = clamp(z.ty, 1 - z.s, 0);
    R.zoomer.style.transform = `translate(${z.tx * 100}%, ${z.ty * 100}%) scale(${z.s})`;
    R.zoomer.style.setProperty("--inv", 1 / z.s);
    R.zoomer.classList.toggle("zoomed", z.s > 1);
    R.zoomVal.textContent = Math.round(z.s * 100) + "%";
  }

  function setTool(t) { S.tool = t; R.tools.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("active", b.dataset.tool === t)); R.zoomer.dataset.tool = t; hint(); }

  function setMode(m) {
    S.mode = m;
    R.modeSeg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.m === m));
    R.who.innerHTML = m === "viewer"
      ? `<span class="live-dot"></span><b>Артём</b>&nbsp;показывает окно «mymeet — Встречи»`
      : `<span class="live-dot"></span><b>Вы</b>&nbsp;показываете окно · ${S.bots.length + 1} зрителя`;
    R.lostBtn.classList.toggle("hidden", m === "streamer");
    R.zoomCtl.classList.toggle("hidden", m === "streamer");
    R.tools.querySelectorAll(".scr-sep").forEach(x => x.classList.toggle("hidden", m === "streamer"));
    R.desk.classList.toggle("hidden", m !== "streamer");
    syncPip();
    if (m === "streamer") { setZoom(1, .5, .5); R.pipSlot.appendChild(R.frame); }
    else { if (S.pipWin) S.pipWin.close(); R.area.insertBefore(R.frame, R.pip); }
    R.frame.classList.toggle("mini", m === "streamer");
    hint();
  }
  function hint() {
    const h = { pointer: "Водите мышкой — ваш курсор видят все", ping: "Клик — показать «сюда» (Alt+клик в любом режиме)", ink: "Рисуйте — линия исчезнет через 3 секунды" }[S.tool];
    R.hint.textContent = S.mode === "streamer"
      ? "Вы работаете в своём окне, а курсоры, пинги и чернила зрителей видите в мини-окне. «Поверх всех окон» — настоящее окно Chrome, которое висит над любыми программами."
      : `${h} · колесо — зум, тянуть — двигать · клавиши 1 / 2 / 3, 0 — сброс зума`;
  }

  function syncPip() {
    R.pip.classList.toggle("hidden", S.mode !== "streamer" || S.pipClosed || !!S.pipWin);
    R.pipOpen.classList.toggle("hidden", S.mode !== "streamer" || !S.pipClosed);
  }

  /* ---------- Document Picture-in-Picture: мини-окно поверх всех программ ---------- */
  async function popOut() {
    if (!("documentPictureInPicture" in window)) return toast("Нужен Chrome или Edge: браузер не умеет мини-окна поверх программ");
    try {
      const w = await documentPictureInPicture.requestWindow({ width: 440, height: 420 });
      document.querySelectorAll("style").forEach(st => w.document.head.appendChild(st.cloneNode(true)));
      w.document.body.className = "pip-body";
      w.document.body.appendChild(R.pipInner);
      R.popBtn.classList.add("hidden");
      S.pipWin = w; R.pip.classList.add("hidden");
      w.addEventListener("pagehide", () => {
        R.pip.appendChild(R.pipInner); R.popBtn.classList.remove("hidden"); S.pipWin = null;
        syncPip();
      });
    } catch (e) { toast("Мини-окно не открылось: " + e.message); }
  }

  /* ---------- pings ---------- */
  function addPing(x, y, name, color, label) {
    const p = { x, y, name, color };
    const d = document.createElement("div"); d.className = "ping"; d.style.setProperty("--c", color);
    d.style.left = x * 100 + "%"; d.style.top = y * 100 + "%";
    d.innerHTML = `<i></i><i></i><span>${label || name + ": сюда"}</span>`;
    R.layer.appendChild(d); p.el = d; S.pings.push(p);
    later(() => { d.remove(); S.pings = S.pings.filter(q => q !== p); }, 4200);
    if (S.mode === "streamer" && name !== "Вы") { toast(`${name} показывает сюда`); beep(); }
  }
  function streamerAnswer() {
    const t = TARGETS[Math.floor(Math.random() * TARGETS.length)];
    S.streamer.tx = t.x; S.streamer.ty = t.y;
    later(() => addPing(t.x, t.y, "Артём", ST_COLOR, `Артём: жми «${t.label}»`), 700);
  }
  let actx;
  function beep() { // звук пинга — чтобы стример заметил, даже если мини-окно не в фокусе
    try { actx = actx || new AudioContext(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.06, actx.currentTime); g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + .25); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + .25); } catch (e) {}
  }

  /* ---------- ink ---------- */
  function startInk(p, color) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("stroke", color); path.dataset.d = `M${p.x * 1600},${p.y * 1000}`; path.setAttribute("d", path.dataset.d);
    R.ink.appendChild(path); return path;
  }
  function addInk(p) { drawing.dataset.d += ` L${p.x * 1600},${p.y * 1000}`; drawing.setAttribute("d", drawing.dataset.d); }
  function fadeInk(path) { later(() => path.classList.add("fade"), 2200); later(() => path.remove(), 3300); }
  function botCircle(cx, cy, color) {
    const path = startInk({ x: cx + .045, y: cy }, color); let a = 0;
    const iv = setInterval(() => { a += .35; const x = cx + Math.cos(a) * .045, y = cy + Math.sin(a) * .07; path.dataset.d += ` L${x * 1600},${y * 1000}`; path.setAttribute("d", path.dataset.d); if (a > 6.6) { clearInterval(iv); fadeInk(path); } }, 30);
  }

  /* ---------- bots ---------- */
  function initBots() {
    S.bots = ["lena", "katya", "gosha"].map((id, i) => {
      const p = PEOPLE.find(q => q.id === id);
      return { name: p.name, color: CUR[i], x: Math.random(), y: Math.random(), tx: .5, ty: .5, lost: false, el: mkCursor(R.layer, p.name, CUR[i]) };
    });
    S.streamer.el = mkCursor(R.layer, "Артём · стример", ST_COLOR, true);
    S.meEl = mkCursor(R.layer, "Вы", ME_COLOR);
  }
  function mkCursor(parent, name, color, big) {
    const d = document.createElement("div"); d.className = "cur" + (big ? " big" : "");
    d.innerHTML = `${cursorSVG(color)}<span style="background:${color};color:#fff">${name}</span>`;
    parent.appendChild(d); return d;
  }
  function botTick() {
    if (!S.running) return;
    const r = Math.random();
    const b = S.bots[Math.floor(Math.random() * S.bots.length)];
    const t = TARGETS[Math.floor(Math.random() * TARGETS.length)];
    if (r < .45) { b.tx = Math.random() * .9 + .05; b.ty = Math.random() * .85 + .08; }
    else if (r < .65) { b.tx = t.x; b.ty = t.y; later(() => addPing(t.x, t.y, b.name, b.color), 900); }
    else if (r < .75) { b.tx = t.x; b.ty = t.y; later(() => botCircle(t.x, t.y, b.color), 900); }
    else if (r < .85 && !S.bots.some(x => x.lost)) { b.lost = true; b.el.classList.add("lost"); renderHelp(); later(() => { b.lost = false; b.el.classList.remove("lost"); renderHelp(); }, 6000); }
    if (S.mode === "viewer" && Math.random() < .5) { S.streamer.tx = t.x; S.streamer.ty = t.y; later(() => clickRipple(t.x, t.y), 800); }
    later(botTick, 1300 + Math.random() * 900);
  }
  function clickRipple(x, y) {
    const d = document.createElement("div"); d.className = "ripple"; d.style.left = x * 100 + "%"; d.style.top = y * 100 + "%";
    R.layer.appendChild(d); setTimeout(() => d.remove(), 600);
  }
  function renderHelp() {
    const lost = S.bots.filter(b => b.lost);
    R.help.innerHTML = `<div class="h-t">Нужна помощь</div>` + (lost.length
      ? lost.map(b => `<div class="h-row"><span class="h-dot" style="background:${b.color}"></span>${b.name} не понимает, где это<button class="btn" data-i="${S.bots.indexOf(b)}">Показать</button></div>`).join("")
      : `<div class="h-empty">Все в теме 👌</div>`);
    R.help.querySelectorAll("button").forEach(btn => btn.onclick = () => {
      const b = S.bots[+btn.dataset.i], t = TARGETS[Math.floor(Math.random() * TARGETS.length)];
      S.streamer.tx = t.x; S.streamer.ty = t.y;
      addPing(t.x, t.y, "Вы", ST_COLOR, `Вы → ${b.name}: жми «${t.label}»`); b.lost = false; b.el.classList.remove("lost"); renderHelp();
    });
  }

  let toastT;
  function toast(text) { R.toast.textContent = text; R.toast.classList.remove("hidden"); clearTimeout(toastT); toastT = setTimeout(() => R.toast.classList.add("hidden"), 2600); }

  /* ---------- render loop ---------- */
  const place = (c, x, y) => { c.style.left = x * 100 + "%"; c.style.top = y * 100 + "%"; };
  function loop() {
    if (!S.running) return;
    S.bots.forEach(b => { b.x += (b.tx - b.x) * .07; b.y += (b.ty - b.y) * .07; place(b.el, b.x, b.y); });
    const st = S.streamer, k = S.mode === "streamer" ? .5 : .12;
    st.x += (st.tx - st.x) * k; st.y += (st.ty - st.y) * k; place(st.el, st.x, st.y);
    S.meEl.style.display = S.mode === "viewer" && S.me.x >= 0 ? "" : "none";
    if (S.me.x >= 0) place(S.meEl, S.me.x, S.me.y);
    S.meEl.classList.toggle("lost", S.lost);

    // стрелки у края для пингов за пределами приближенной области
    const z = S.zoom; let html = "";
    if (z.s > 1) S.pings.forEach(p => {
      const vx = z.tx + p.x * z.s, vy = z.ty + p.y * z.s;
      if (vx > .02 && vx < .98 && vy > .02 && vy < .98) return;
      const cx = clamp(vx, .05, .95), cy = clamp(vy, .08, .92), ang = Math.atan2(vy - cy, vx - cx) * 180 / Math.PI;
      html += `<div class="arrow" style="left:${cx * 100}%;top:${cy * 100}%;--c:${p.color}"><b style="transform:rotate(${ang}deg)">➜</b><span>${p.name}</span></div>`;
    });
    if (R.edge.innerHTML !== html) R.edge.innerHTML = html;
    (S.pipWin || window).requestAnimationFrame(loop); // в PiP-окне rAF не засыпает, когда вкладка созвона скрыта
  }

  window.ScreenShare = {
    start() {
      if (!R.frame) { build(); initBots(); renderHelp(); }
      if (S.running) return; S.running = true; loop(); botTick();
    },
    stop() { S.running = false; S.timers.forEach(clearTimeout); S.timers = []; if (S.pipWin) S.pipWin.close(); },
  };
})();
