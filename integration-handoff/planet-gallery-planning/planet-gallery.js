/*!
 * <planet-gallery> — 3D-«планета» из карточек с выбором и приоритетом.
 * Без зависимостей. Подключение: <script src="planet-gallery.js" defer></script>
 *
 * Данные:   el.items = [{ id, title, category?, description?, image?, background?, tags?, meta? }, ...]
 * Выбор:    el.selected            -> ['id1','id2',...]  (порядок = приоритет; первые main-count — основной выбор)
 *           el.selected = ['id1']  — задать программно
 * Методы:   el.focusItem(id), el.zoomOut(), el.clearSelection()
 * События:  'selectionchange'  detail: { ids, main: [item], extra: [item] }
 *           'focuschange'      detail: { item | null }
 * Атрибуты: main-count="2"  hold-ms="900"  no-idle  no-fonts
 * Тексты:   el.labels = { selected: 'ВЫБРАНО', main: 'ОСНОВНОЙ ВЫБОР', ... } (см. DEFAULT_LABELS)
 */
(function () {
  if (customElements.get('planet-gallery')) return;

  /* ---------- константы геометрии (во «внутренних» пикселях, затем масштабируются) ---------- */
  const SIZE = 76;          // сторона карточки
  const GAP = 16;           // зазор между карточками
  const P = 1400;           // перспектива
  const MIN_R = 300;        // минимальный радиус планеты
  const ZOOM_SCALE = 2.4;   // во сколько раз приближается поверхность
  const POP = 110;          // насколько выдвигается карточка в фокусе
  const POP_GROW = 0.18;    // насколько она увеличивается (18 %)

  const DEFAULT_LABELS = {
    selected: 'ВЫБРАНО', clear: 'Очистить', main: 'ОСНОВНОЙ ВЫБОР', extra: 'ДОПОЛНИТЕЛЬНО',
    empty: 'Приблизьте карточку и зажмите её ~1 секунду, чтобы добавить сюда',
    card: 'КАРТОЧКА', holdHint: 'Зажмите карточку ~1 секунду, чтобы выбрать',
    inMain: 'Основной выбор', inExtra: 'Дополнительно', holdRemove: 'Зажмите снова, чтобы убрать',
    help: 'ТЯНИТЕ — ВРАЩАТЬ · КЛИК — ПРИБЛИЗИТЬ · КОЛЕСО ↑ / ↓ — ЗУМ · ЗАЖМИТЕ — ВЫБРАТЬ',
    move: 'Переместить', open: 'Открыть', remove: 'Убрать', stage: 'Галерея карточек',
    planning: 'ПРОЕКТИРУЕМ ОТПУСК', planned: 'Отпуск спроектирован', edit: 'Изменить выбор',
    months: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
    nights: (n) => { const a = n % 10, b = n % 100; return n + (a === 1 && b !== 11 ? ' ночь' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? ' ночи' : ' ночей'); }
  };
  const FONT_URL = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;700&display=swap';

  const CSS = `
:host{display:block;position:relative;min-height:420px;height:640px;overflow:hidden;
  --pg-accent:#F2B544; --pg-bg:#07090D; --pg-bg2:#121826; --pg-panel:rgba(16,20,30,.78); --pg-border:#1E2532;
  --pg-line:#2A3344; --pg-text:#E8ECF2; --pg-muted:#9AA3B4; --pg-dim:#6B7487; --pg-danger:#FF6B6B;
  --pg-font:Inter,system-ui,sans-serif; --pg-mono:'JetBrains Mono',ui-monospace,monospace; --pg-serif:'Cormorant Garamond',Georgia,serif;
  --pg-card-radius:10px}
*{box-sizing:border-box}
.root{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,var(--pg-bg2) 0%,var(--pg-bg) 60%);color:var(--pg-text);font-family:var(--pg-font);user-select:none;-webkit-user-select:none}
.stage{position:absolute;inset:0;overflow:hidden;touch-action:none;cursor:grab;outline:none}
.stage.grabbing{cursor:grabbing}
.stage:focus-visible{box-shadow:inset 0 0 0 2px var(--pg-accent)}
.sphere{position:absolute;width:0;height:0;transform-style:preserve-3d}
.card{position:absolute;left:${-SIZE / 2}px;top:${-SIZE / 2}px;width:${SIZE}px;height:${SIZE}px;border-radius:var(--pg-card-radius);overflow:hidden;
  backface-visibility:hidden;-webkit-backface-visibility:hidden;pointer-events:none;background:#1A2030 center/cover no-repeat;transition:box-shadow .35s}
.card img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none}
.card::after{content:'';position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 2px transparent;transition:box-shadow .3s}
.card.focus::after{box-shadow:inset 0 0 0 2px rgba(255,255,255,.85)}
.card.sel{box-shadow:0 0 0 2px var(--pg-accent),0 0 26px color-mix(in srgb,var(--pg-accent) 65%,transparent)}
.card.sel.extra{box-shadow:0 0 0 2px color-mix(in srgb,var(--pg-accent) 55%,transparent),0 0 14px color-mix(in srgb,var(--pg-accent) 35%,transparent)}
.fillp{position:absolute;inset:0;z-index:1}
.ring{position:absolute;inset:0;z-index:2;border-radius:inherit;padding:3px;
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.vignette{position:absolute;border-radius:50%;pointer-events:none;
  background:radial-gradient(circle,transparent 48%,color-mix(in srgb,var(--pg-bg) 50%,transparent) 68%,color-mix(in srgb,var(--pg-bg) 85%,transparent) 76%,transparent 78%)}
.caption{position:absolute;width:400px;margin-left:-200px;text-align:center;pointer-events:none}
.caption .t{font-family:var(--pg-serif);font-size:24px;font-weight:600;color:var(--pg-text)}
.caption .m{font-family:var(--pg-mono);font-size:10px;letter-spacing:.22em;color:var(--pg-dim);margin-top:4px}
.panel{position:absolute;border-radius:16px;background:var(--pg-panel);border:1px solid var(--pg-border);
  backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);z-index:5}
.desc{left:32px;top:32px;width:300px;max-height:calc(100% - 64px);overflow:auto;padding:24px;display:flex;flex-direction:column;gap:14px;transition:opacity .25s,transform .25s}
.desc.off{opacity:0;transform:translateX(-24px);pointer-events:none}
.mono{font-family:var(--pg-mono);font-size:10px;letter-spacing:.22em;color:var(--pg-dim)}
.desc h2{margin:0;font-family:var(--pg-serif);font-size:38px;line-height:1.05;font-weight:600;color:#F2EEE6}
.tags{display:flex;gap:6px;flex-wrap:wrap}
.tag{font-family:var(--pg-mono);font-size:10px;letter-spacing:.14em;padding:5px 9px;border-radius:999px;border:1px solid var(--pg-line);color:#C9CFDA}
.desc p{margin:0;font-size:13px;line-height:1.65;color:var(--pg-muted)}
.metas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding-top:12px;border-top:1px solid var(--pg-border)}
.metas:empty{display:none}
.metas div{display:flex;flex-direction:column;gap:3px}
.metas span:first-child{font-family:var(--pg-mono);font-size:10px;letter-spacing:.14em;color:var(--pg-dim)}
.metas span:last-child{font-size:13px;color:var(--pg-text)}
.hintbox{display:flex;align-items:center;gap:10px;padding:12px;border-radius:12px;font-size:12px;line-height:1.4;border:1px solid var(--pg-line);background:#121722;color:var(--pg-muted)}
.hintbox.on{border-color:color-mix(in srgb,var(--pg-accent) 40%,transparent);background:color-mix(in srgb,var(--pg-accent) 8%,transparent);color:var(--pg-accent)}
.selp{right:32px;top:32px;width:264px;max-height:calc(100% - 64px);padding:16px;display:flex;flex-direction:column;gap:12px}
.selhead{height:24px;display:flex;align-items:center;justify-content:space-between}
.selhead .cnt{font-family:var(--pg-mono);font-size:11px;font-weight:700;letter-spacing:.18em;color:var(--pg-accent)}
.clear{border:none;background:none;padding:4px 6px;font:inherit;font-size:12px;color:#8A94A6;cursor:pointer}
.clear:hover{color:var(--pg-text)}
.scroll{overflow:auto;min-height:0;scrollbar-width:none}
.scroll::-webkit-scrollbar{display:none}
.empty{padding:18px 12px;border:1px dashed var(--pg-line);border-radius:12px;font-size:12px;line-height:1.5;color:var(--pg-dim);text-align:center}
.list{position:relative;display:flex;flex-direction:column;gap:8px}
.sec{font-family:var(--pg-mono);font-size:9px;font-weight:700;letter-spacing:.18em;color:var(--pg-accent);padding:0 2px}
.sec.ext{color:var(--pg-dim);border-top:1px solid var(--pg-border);padding-top:10px;margin-top:2px}
.row{position:relative;display:flex;align-items:center;gap:4px;height:56px;padding:4px 4px 4px 2px;border-radius:12px;border:1px solid var(--pg-border);background:#141A26;transition:background .2s,border-color .2s}
.row.main{border-color:color-mix(in srgb,var(--pg-accent) 33%,transparent);background:color-mix(in srgb,var(--pg-accent) 7%,#10141E)}
.row.drag{z-index:3;box-shadow:0 10px 24px rgba(0,0,0,.5);transition:none}
.grip{flex:none;width:22px;height:44px;border:none;border-radius:6px;background:transparent;color:#4E576A;cursor:grab;touch-action:none;display:flex;align-items:center;justify-content:center;padding:0}
.grip:hover,.grip:focus-visible{color:var(--pg-muted);background:#1E2532}
.open{flex:1;min-width:0;display:flex;align-items:center;gap:10px;border:none;background:none;padding:0;cursor:pointer;text-align:left;color:inherit;font:inherit}
.thumb{position:relative;display:block;flex:none;width:48px;height:48px;border-radius:8px;overflow:hidden;background:#1A2030 center/cover no-repeat;box-shadow:0 0 0 1px color-mix(in srgb,var(--pg-accent) 33%,transparent)}
.row.main .thumb{box-shadow:0 0 0 1px var(--pg-accent)}
.thumb img{display:block;width:100%;height:100%;object-fit:cover}
.badge{position:absolute;left:3px;top:3px;min-width:14px;height:14px;padding:0 3px;border-radius:7px;font-family:var(--pg-mono);font-size:9px;font-weight:700;line-height:14px;text-align:center;background:rgba(10,12,18,.8);color:#C9CFDA}
.row.main .badge{background:var(--pg-accent);color:#14110A}
.txt{display:flex;flex-direction:column;gap:2px;min-width:0}
.txt b{font-size:13px;font-weight:500;color:var(--pg-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.txt i{font-style:normal;font-family:var(--pg-mono);font-size:9px;letter-spacing:.16em;color:var(--pg-dim)}
.x{flex:none;width:28px;height:28px;border:none;border-radius:8px;background:transparent;color:var(--pg-dim);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}
.x:hover,.x:focus-visible{color:var(--pg-text);background:#222A38}
button:focus-visible{outline:2px solid var(--pg-accent);outline-offset:1px}
.fly{position:absolute;z-index:50;pointer-events:none;overflow:hidden;background:#1A2030 center/cover no-repeat;
  box-shadow:0 0 0 2px var(--pg-accent),0 0 40px color-mix(in srgb,var(--pg-accent) 60%,transparent)}
.fly img{display:block;width:100%;height:100%;object-fit:cover}
.help{position:absolute;left:0;right:0;bottom:18px;text-align:center;font-family:var(--pg-mono);font-size:11px;letter-spacing:.12em;color:#4E576A;pointer-events:none}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
/* узкий экран: выбранные — лента сверху, описание — шторка снизу */
.narrow .desc{left:12px;right:12px;top:auto;bottom:12px;width:auto;max-height:44%;padding:16px;gap:10px}
.narrow .desc.off{transform:translateY(24px)}
.narrow .desc h2{font-size:28px}
.narrow .selp{left:12px;right:12px;top:12px;width:auto;padding:10px 12px;gap:8px}
.narrow .list{flex-direction:row;align-items:center;gap:6px}
.narrow .row{height:auto;padding:0;border:none;background:none;gap:0;flex-direction:column}
.narrow .row .txt,.narrow .row .x{display:none}
.narrow .row .grip{width:48px;height:12px}
.narrow .row .grip svg{transform:rotate(90deg)}
.narrow .sec{writing-mode:vertical-rl;transform:rotate(180deg);font-size:8px;padding:0}
.narrow .sec.ext{border-top:none;border-right:1px solid var(--pg-border);padding:0 0 0 6px;margin:0}
.narrow .help{display:none}
/* ---------- проектировка отпуска ---------- */
.root.planning .stage{pointer-events:none}
.root.planning .desc,.root.planning .selp,.root.planning .help,.root.planning .caption{transition:opacity .35s,transform .35s}
.root.planning.hidep .desc,.root.planning.hidep .selp,.root.planning.hidep .help,.root.planning.hidep .caption{opacity:0;pointer-events:none}
.plan{position:absolute;inset:0;z-index:20;pointer-events:none}
.plan > svg{position:absolute;inset:0;overflow:visible}
.result svg{display:block}
.pcenter{position:absolute;display:flex;flex-direction:column;align-items:center;gap:6px;transform:translate(-50%,-50%);text-align:center;white-space:nowrap}
.pcenter .k{font-family:var(--pg-mono);font-size:10px;font-weight:700;letter-spacing:.28em;color:var(--pg-accent)}
.pcenter .pct{font-family:var(--pg-serif);font-weight:600;color:var(--pg-text);line-height:1;font-variant-numeric:tabular-nums}
.pcenter .d{font-family:var(--pg-mono);font-size:10px;letter-spacing:.16em;color:var(--pg-muted)}
.pthumb{position:absolute;overflow:hidden;background:#1A2030 center/cover no-repeat;border-radius:10px;will-change:transform,opacity;
  box-shadow:0 0 0 1px color-mix(in srgb,var(--pg-accent) 45%,transparent),0 8px 24px rgba(0,0,0,.45)}
.pthumb.main{box-shadow:0 0 0 2px var(--pg-accent),0 0 22px color-mix(in srgb,var(--pg-accent) 55%,transparent)}
.pthumb img{display:block;width:100%;height:100%;object-fit:cover}
.pthumb .badge{left:4px;top:4px}
.pthumb.main .badge{background:var(--pg-accent);color:#14110A}
.result{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;pointer-events:auto;opacity:0}
.result h3{margin:0;font-family:var(--pg-serif);font-size:34px;font-weight:600;color:#F2EEE6}
.result .d{font-family:var(--pg-mono);font-size:11px;letter-spacing:.18em;color:var(--pg-muted)}
.result .picks{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:90vw}
.result .pk{position:relative;width:44px;height:44px;border-radius:8px;overflow:hidden;background:#1A2030 center/cover no-repeat;box-shadow:0 0 0 1px color-mix(in srgb,var(--pg-accent) 40%,transparent)}
.result .pk.main{width:64px;height:64px;box-shadow:0 0 0 2px var(--pg-accent)}
.result .pk img{display:block;width:100%;height:100%;object-fit:cover}
.result .again{margin-top:4px;border:1px solid var(--pg-line);background:#121722;color:var(--pg-text);font:inherit;font-size:13px;padding:10px 16px;border-radius:10px;cursor:pointer}
.result .again:hover{border-color:var(--pg-accent)}
@media (prefers-reduced-motion:reduce){.desc,.row,.card{transition:none}}
`;

  const GRIP_SVG = '<svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="3" r="1.4"/><circle cx="9" cy="3" r="1.4"/><circle cx="3" cy="8" r="1.4"/><circle cx="9" cy="8" r="1.4"/><circle cx="3" cy="13" r="1.4"/><circle cx="9" cy="13" r="1.4"/></svg>';
  const X_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const CLOCK_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

  /* ---------- кватернионы ---------- */
  const qAxis = (a, ang) => { const s = Math.sin(ang / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(ang / 2)]; };
  const qMul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
  const qNorm = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return q.map((v) => v / l); };
  const qSlerp = (a, b, t) => {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) { b = b.map((v) => -v); d = -d; }
    if (d > 0.9995) return qNorm(a.map((v, i) => v + (b[i] - v) * t));
    const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return a.map((v, i) => v * wa + b[i] * wb);
  };
  const qMat = ([x, y, z, w]) => [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]
  ];
  const m3d = (m, t, k = 1) => {
    const f = (v) => v.toFixed(5);
    return `matrix3d(${f(m[0][0] * k)},${f(m[1][0] * k)},${f(m[2][0] * k)},0,${f(m[0][1] * k)},${f(m[1][1] * k)},${f(m[2][1] * k)},0,${f(m[0][2] * k)},${f(m[1][2] * k)},${f(m[2][2] * k)},0,${f(t[0])},${f(t[1])},${f(t[2])},1)`;
  };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const hue = (str) => { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

  class PlanetGallery extends HTMLElement {
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      const style = el('style'); style.textContent = CSS;
      root.append(style);
      this.$ = {};
      this._items = [];
      this._sel = [];
      this._labels = { ...DEFAULT_LABELS };
      this.slots = [];
      this.q = qMul(qAxis([0, 1, 0], -0.5), qAxis([1, 0, 0], 0.22));
      this.zoom = 0; this.w = [0, 0, 0]; this.anim = null; this.drag = null;
      this.focused = null; this.hold = 0; this.holdStart = 0; this.pressHeld = false; this.moved = false;
      this.lastInteract = 0; this.snapped = true; this.wheelT = 0;
      this.W = 800; this.H = 600; this.s = 1; this.R = MIN_R;
      this.buildShell();
    }

    /* ---------- публичное API ---------- */
    get items() { return this._items.slice(); }
    set items(list) {
      this._items = (Array.isArray(list) ? list : []).filter((it) => it && it.id != null).map((it) => ({ ...it, id: String(it.id) }));
      this.byId = new Map(this._items.map((it) => [it.id, it]));
      this._sel = this._sel.filter((id) => this.byId.has(id));
      this.focused = null; this.zoom = 0; this.anim = null;
      this.buildSphere(); this.renderList(); this.renderDesc(); this.dirty = true;
    }
    get selected() { return this._sel.slice(); }
    set selected(ids) {
      this._sel = (Array.isArray(ids) ? ids : []).map(String).filter((id, i, a) => this.byId && this.byId.has(id) && a.indexOf(id) === i);
      this.afterSelChange(false);
    }
    get labels() { return { ...this._labels }; }
    set labels(v) { this._labels = { ...DEFAULT_LABELS, ...(v || {}) }; this.applyLabels(); this.renderList(); this.renderDesc(); }
    get mainCount() { const n = parseInt(this.getAttribute('main-count'), 10); return Number.isFinite(n) && n >= 0 ? n : 2; }
    get holdMs() { const n = parseInt(this.getAttribute('hold-ms'), 10); return Number.isFinite(n) && n > 100 ? n : 900; }

    focusItem(id) {
      const i = this.slots.findIndex((s) => s.item.id === String(id));
      if (i >= 0) this.focusSlot(i, 1);
    }
    zoomOut() {
      this.anim = { q0: this.q, q1: this.q, z0: this.zoom, z1: 0, t0: performance.now(), dur: 600 };
      this.holdStart = 0; this.hold = 0;
      this.setFocus(null);
    }
    clearSelection() { this._sel = []; this.afterSelChange(true); }

    /**
     * Анимация «проектировки отпуска» на месте планеты.
     * opts: { start:'YYYY-MM-DD', end:'YYYY-MM-DD', nights?, duration?=1500, showResult?=true }
     * Возвращает Promise, который выполняется по окончании; также событие 'planningdone'.
     */
    plan(opts = {}) {
      if (this.planState) return this.planState.promise;
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const D = Math.max(600, +opts.duration || 1500) * (reduce ? 0.5 : 1);
      let resolve; const promise = new Promise((r) => { resolve = r; });
      this.zoomOut(); this.holdStart = 0; this.drag = null; this.w = [0, 0, 0];
      this.planState = { t0: performance.now(), D, opts, resolve, promise, done: false, showResult: opts.showResult !== false };
      this.buildPlan();
      this.$.root.classList.add('planning');
      requestAnimationFrame(() => this.$.root.classList.add('hidep'));
      return promise;
    }
    /** Вернуться от результата к планете. */
    resetPlanning() {
      const ps = this.planState; if (!ps) return;
      this.planState = null;
      const $ = this.$;
      $.plan.style.transition = 'opacity .35s'; $.plan.style.opacity = '0';
      $.stage.style.transition = 'opacity .5s, transform .6s cubic-bezier(.2,.8,.2,1)';
      $.stage.style.opacity = '1'; $.stage.style.transform = ''; $.stage.style.filter = '';
      $.root.classList.remove('hidep');
      setTimeout(() => { $.root.classList.remove('planning'); if ($.plan) { $.plan.remove(); $.plan = null; } $.stage.style.transition = ''; }, 400);
      this.lastInteract = performance.now(); this.dirty = true;
      this.dispatchEvent(new CustomEvent('planningreset', { bubbles: true, composed: true }));
    }

    /* ---------- жизненный цикл ---------- */
    connectedCallback() {
      if (!this.hasAttribute('no-fonts') && !document.querySelector('link[data-pg-fonts]')) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONT_URL; l.dataset.pgFonts = '';
        document.head.appendChild(l);
      }
      this.ro = new ResizeObserver(() => this.measure());
      this.ro.observe(this);
      this.measure();
      this.alive = true;
      this.lastT = 0;
      this.raf = requestAnimationFrame((t) => this.loop(t));
    }
    disconnectedCallback() {
      this.alive = false;
      cancelAnimationFrame(this.raf);
      clearTimeout(this.flyT1); clearTimeout(this.flyT2);
      if (this.ro) this.ro.disconnect();
    }
    measure() {
      const r = this.getBoundingClientRect();
      this.W = r.width || 800; this.H = r.height || 600;
      this.narrow = this.W < 820;
      this.$.root.classList.toggle('narrow', this.narrow);
      this.s = Math.max(0.42, Math.min(1.25, Math.min(this.W, this.H) / 760)) * (this.narrow ? 0.9 : 1);
      this.cx = this.W / 2; this.cy = this.H / 2 + (this.narrow ? 24 : 0);
      this.dirty = true;
    }

    /* ---------- DOM ---------- */
    buildShell() {
      const $ = this.$;
      $.root = el('div', 'root');
      $.stage = el('div', 'stage'); $.stage.tabIndex = 0; $.stage.setAttribute('role', 'application');
      $.sphere = el('div', 'sphere');
      $.vig = el('div', 'vignette');
      $.stage.append($.sphere, $.vig);
      $.caption = el('div', 'caption'); $.capT = el('div', 't'); $.capM = el('div', 'm'); $.caption.append($.capT, $.capM);

      $.desc = el('aside', 'panel desc off');
      $.dNum = el('div', 'mono'); $.dTitle = el('h2'); $.dTags = el('div', 'tags'); $.dText = el('div');
      $.dText.style.cssText = 'display:flex;flex-direction:column;gap:10px';
      $.dMeta = el('div', 'metas'); $.dHint = el('div', 'hintbox'); $.dHint.innerHTML = CLOCK_SVG; $.dHintT = el('span'); $.dHint.append($.dHintT);
      $.desc.append($.dNum, $.dTitle, $.dTags, $.dText, $.dMeta, $.dHint);

      $.selp = el('aside', 'panel selp');
      const head = el('div', 'selhead'); $.cnt = el('span', 'cnt');
      $.clear = el('button', 'clear'); $.clear.type = 'button';
      $.clear.addEventListener('click', () => this.clearSelection());
      head.append($.cnt, $.clear);
      $.scroll = el('div', 'scroll'); $.empty = el('div', 'empty'); $.list = el('div', 'list');
      $.secMain = el('div', 'sec'); $.secExtra = el('div', 'sec ext');
      $.scroll.append($.empty, $.list);
      $.selp.append(head, $.scroll);

      $.help = el('div', 'help');
      $.live = el('div', 'sr'); $.live.setAttribute('aria-live', 'polite');
      $.root.append($.stage, $.caption, $.desc, $.selp, $.help, $.live);
      this.shadowRoot.append($.root);
      this.rows = new Map();
      this.applyLabels();
      this.bindStage();
    }
    applyLabels() {
      const L = this._labels, $ = this.$;
      $.clear.textContent = L.clear; $.empty.textContent = L.empty; $.help.textContent = L.help;
      $.secMain.textContent = L.main; $.secExtra.textContent = L.extra;
      $.stage.setAttribute('aria-label', L.stage);
    }
    fillMedia(node, item) {
      node.textContent = '';
      if (item.image) {
        const img = el('img'); img.src = item.image; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
        node.append(img); node.style.background = '';
      } else {
        node.style.background = item.background || `linear-gradient(160deg,hsl(${hue(item.id)} 45% 32%),hsl(${(hue(item.id) + 40) % 360} 50% 14%))`;
      }
    }
    buildSphere() {
      const n = this._items.length;
      this.$.sphere.textContent = '';
      this.slots = [];
      if (!n) return;
      // подбираем радиус так, чтобы хватило мест; если карточек меньше — они повторяются
      let R = MIN_R, layout;
      for (;;) {
        layout = this.layout(R);
        if (layout.length >= n || R > 1400) break;
        R += 20;
      }
      this.R = R;
      const repeat = !this.hasAttribute('no-repeat');
      const count = repeat ? layout.length : Math.min(n, layout.length);
      for (let i = 0; i < count; i++) {
        const { lat, lon } = layout[i];
        const item = this._items[i % n];
        const qL = qMul(qAxis([0, 1, 0], lon), qAxis([1, 0, 0], lat));
        const L = qMat(qL);
        const nrm = [L[0][2], L[1][2], L[2][2]];
        const node = el('div', 'card');
        this.fillMedia(node, item);
        node.style.transform = m3d(L, [nrm[0] * R, nrm[1] * R, nrm[2] * R]);
        this.$.sphere.append(node);
        this.slots.push({ item, L, nrm, node, target: [-qL[0], -qL[1], -qL[2], qL[3]], pop: 0, popShown: 0 });
      }
      this.applyCardClasses();
    }
    layout(R) {
      const step = (SIZE + GAP) / R, out = [];
      const rows = [0];
      for (let r = 1; r * step < 1.35; r++) rows.push(r, -r);
      for (const r of rows) {
        const lat = r * step, cnt = Math.max(1, Math.floor(2 * Math.PI * R * Math.cos(lat) / (SIZE + 18)));
        for (let j = 0; j < cnt; j++) out.push({ lat, lon: (j + (Math.abs(r) % 2) * 0.5) / cnt * Math.PI * 2 });
      }
      return out;
    }

    /* ---------- геометрия ---------- */
    tz(z) { return z * (P * (1 - 1 / ZOOM_SCALE) - this.R); }
    project(i, z0 = this.zoom) {
      const sl = this.slots[i], M = qMat(this.q), n = sl.nrm, r = this.R + POP * sl.pop;
      const vx = M[0][0] * n[0] + M[0][1] * n[1] + M[0][2] * n[2];
      const vy = M[1][0] * n[0] + M[1][1] * n[1] + M[1][2] * n[2];
      const vz = M[2][0] * n[0] + M[2][1] * n[1] + M[2][2] * n[2];
      const z = vz * r + this.tz(z0), sc = P / (P - z);
      return { x: this.cx + vx * r * sc * this.s, y: this.cy + vy * r * sc * this.s, half: SIZE / 2 * sc * this.s * (1 + POP_GROW * sl.pop), vz, z };
    }
    localPt(e) { const r = this.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    slotAt(e) {
      const [px, py] = this.localPt(e);
      let best = null, bz = -1e9, near = null, nd = 1e9;
      for (let i = 0; i < this.slots.length; i++) {
        const p = this.project(i);
        if (p.vz < 0.2 || p.z > P - 50) continue;
        const dx = Math.abs(p.x - px), dy = Math.abs(p.y - py);
        if (dx < p.half && dy < p.half && p.z > bz) { bz = p.z; best = i; }
        const q = Math.max(dx, dy) / p.half;
        if (p.vz > 0.6 && q < (this.zoom > 0.5 ? 1.45 : 1.6) && q < nd) { nd = q; near = i; }
      }
      return best != null ? best : near;
    }
    frontmost() {
      const M = qMat(this.q); let best = 0, bz = -2;
      this.slots.forEach((s, i) => { const z = M[2][0] * s.nrm[0] + M[2][1] * s.nrm[1] + M[2][2] * s.nrm[2]; if (z > bz) { bz = z; best = i; } });
      return best;
    }
    zoomTarget() { return this.anim && this.anim.z1 != null ? this.anim.z1 : this.zoom; }
    onFocused(e) { return this.zoom > 0.9 && this.focused != null && this.slotAt(e) === this.focused; }

    /* ---------- поведение ---------- */
    setFocus(i) {
      if (this.focused === i) return;
      this.focused = i;
      this.applyCardClasses(); this.renderDesc();
      const item = i == null ? null : this.slots[i].item;
      if (item) this.$.live.textContent = item.title || '';
      this.dispatchEvent(new CustomEvent('focuschange', { detail: { item }, bubbles: true, composed: true }));
    }
    focusSlot(i, z1) {
      if (i == null || !this.slots[i]) return;
      this.w = [0, 0, 0]; this.snapped = true;
      this.anim = { q0: this.q, q1: this.slots[i].target, z0: this.zoom, z1, t0: performance.now(), dur: 750 };
      this.setFocus(i);
    }
    toggleSelect() {
      const i = this.focused; if (i == null) return;
      const id = this.slots[i].item.id;
      if (this._sel.includes(id)) { this._sel = this._sel.filter((x) => x !== id); this.afterSelChange(true); return; }
      this._sel = [...this._sel, id];
      this.flyId = id;
      this.afterSelChange(true);
      this.startFly(i, id);
    }
    afterSelChange(emit) {
      this.applyCardClasses(); this.renderList(); this.renderDesc();
      if (emit) {
        const items = this._sel.map((id) => this.byId.get(id));
        this.dispatchEvent(new CustomEvent('selectionchange', {
          detail: { ids: this._sel.slice(), main: items.slice(0, this.mainCount), extra: items.slice(this.mainCount) },
          bubbles: true, composed: true
        }));
      }
    }
    applyCardClasses() {
      const pos = new Map(this._sel.map((id, k) => [id, k]));
      this.slots.forEach((s, i) => {
        const k = pos.get(s.item.id);
        s.node.classList.toggle('sel', k != null);
        s.node.classList.toggle('extra', k != null && k >= this.mainCount);
        s.node.classList.toggle('focus', i === this.focused && this.zoomTarget() > 0.5);
      });
    }
    startFly(i, id) {
      const row = this.rows.get(id); if (!row) return;
      const thumb = row.querySelector('.thumb');
      const host = this.getBoundingClientRect(), tr = thumb.getBoundingClientRect();
      const p = this.project(i);
      const fly = el('div', 'fly');
      this.fillMedia(fly, this.slots[i].item);
      Object.assign(fly.style, { left: p.x - p.half + 'px', top: p.y - p.half + 'px', width: p.half * 2 + 'px', height: p.half * 2 + 'px', borderRadius: '24px' });
      this.$.root.append(fly);
      thumb.style.opacity = '0';
      clearTimeout(this.flyT1); clearTimeout(this.flyT2);
      if (this.flyEl) this.flyEl.remove();
      this.flyEl = fly;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const e = 'cubic-bezier(.55,0,.2,1)';
        fly.style.transition = `left .7s ${e},top .7s ${e},width .7s ${e},height .7s ${e},border-radius .7s,box-shadow .7s`;
        Object.assign(fly.style, { left: tr.left - host.left + 'px', top: tr.top - host.top + 'px', width: tr.width + 'px', height: tr.height + 'px', borderRadius: '8px', boxShadow: '0 0 0 1px var(--pg-accent)' });
      }));
      this.flyT2 = setTimeout(() => {
        fly.remove(); if (this.flyEl === fly) this.flyEl = null;
        const r2 = this.rows.get(id); if (r2) r2.querySelector('.thumb').style.opacity = '';
        this.flyId = null;
      }, 760);
    }

    /* ---------- описание ---------- */
    renderDesc() {
      const $ = this.$, L = this._labels;
      const sl = this.focused != null ? this.slots[this.focused] : null;
      const on = !!sl && this.zoomTarget() > 0.5;
      $.desc.classList.toggle('off', !on);
      $.caption.style.display = on ? '' : 'none';
      if (!sl) return;
      const it = sl.item, k = this._sel.indexOf(it.id);
      $.dNum.textContent = L.card + (it.category ? ' · ' + it.category : '');
      $.dTitle.textContent = it.title || '';
      $.dTags.textContent = '';
      (it.tags || []).forEach((t) => $.dTags.append(el('span', 'tag', t)));
      $.dTags.style.display = (it.tags || []).length ? '' : 'none';
      $.dText.textContent = '';
      String(it.description || '').split(/\n\s*\n/).filter(Boolean).forEach((p) => $.dText.append(el('p', null, p)));
      $.dMeta.textContent = '';
      (it.meta || []).forEach((m) => { const d = el('div'); d.append(el('span', null, m.label), el('span', null, m.value)); $.dMeta.append(d); });
      $.dHint.classList.toggle('on', k >= 0);
      $.dHintT.textContent = k >= 0 ? `${k < this.mainCount ? L.inMain : L.inExtra} · №${k + 1}. ${L.holdRemove}` : L.holdHint;
      $.capT.textContent = it.title || '';
      $.capM.textContent = it.category || '';
    }

    /* ---------- список выбранных ---------- */
    makeRow(id) {
      const L = this._labels, item = this.byId.get(id);
      const row = el('div', 'row'); row.dataset.id = id;
      const grip = el('button', 'grip'); grip.type = 'button'; grip.innerHTML = GRIP_SVG;
      const open = el('button', 'open'); open.type = 'button';
      const thumb = el('span', 'thumb'); this.fillMedia(thumb, item);
      const badge = el('span', 'badge'); thumb.append(badge);
      const txt = el('span', 'txt'); const b = el('b', null, item.title || ''); const meta = el('i'); txt.append(b, meta);
      open.append(thumb, txt);
      const x = el('button', 'x'); x.type = 'button'; x.innerHTML = X_SVG;
      grip.setAttribute('aria-label', `${L.move}: ${item.title || ''}`);
      open.setAttribute('aria-label', `${L.open}: ${item.title || ''}`);
      x.setAttribute('aria-label', `${L.remove}: ${item.title || ''}`);
      row.append(grip, open, x);
      open.addEventListener('click', () => { this.lastInteract = performance.now(); this.focusItem(id); });
      x.addEventListener('click', () => { this._sel = this._sel.filter((v) => v !== id); this.afterSelChange(true); });
      grip.addEventListener('keydown', (e) => {
        const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
        if (!d) return;
        e.preventDefault();
        const k = this._sel.indexOf(id), j = k + d;
        if (j < 0 || j >= this._sel.length) return;
        const a = this._sel.slice(); [a[k], a[j]] = [a[j], a[k]]; this._sel = a;
        this.afterSelChange(true); grip.focus();
      });
      grip.addEventListener('pointerdown', (e) => this.rowDown(id, e));
      grip.addEventListener('pointermove', (e) => this.rowMove(e));
      grip.addEventListener('pointerup', () => this.rowUp());
      grip.addEventListener('pointercancel', () => this.rowUp());
      return row;
    }
    renderList(flip = true) {
      const $ = this.$, sel = this._sel, mc = this.mainCount;
      $.cnt.textContent = `${this._labels.selected} · ${sel.length}`;
      $.clear.style.display = sel.length ? '' : 'none';
      $.empty.style.display = sel.length ? 'none' : '';
      const before = new Map();
      if (flip) this.rows.forEach((r, id) => before.set(id, [r.offsetLeft, r.offsetTop]));
      for (const [id, r] of this.rows) if (!sel.includes(id)) { r.remove(); this.rows.delete(id); }
      const order = [];
      if (sel.length && mc > 0) order.push($.secMain);
      sel.forEach((id, k) => {
        if (k === mc && k > 0) order.push($.secExtra);
        let r = this.rows.get(id);
        if (!r) { r = this.makeRow(id); this.rows.set(id, r); }
        r.classList.toggle('main', k < mc);
        r.querySelector('.badge').textContent = k < mc ? String(k + 1) : '+';
        r.querySelector('i').textContent = `№${k + 1}${this.byId.get(id).category ? ' · ' + this.byId.get(id).category : ''}`;
        if (this.flyId === id) r.querySelector('.thumb').style.opacity = '0';
        order.push(r);
      });
      if (!(sel.length > mc && mc > 0) && $.secExtra.parentNode) $.secExtra.remove();
      if (!sel.length && $.secMain.parentNode) $.secMain.remove();
      order.forEach((n, i) => { if ($.list.children[i] !== n) $.list.insertBefore(n, $.list.children[i] || null); });
      if (flip) {
        this.rows.forEach((r, id) => {
          const b = before.get(id); if (!b || (this.dragRow && this.dragRow.id === id)) return;
          const dx = b[0] - r.offsetLeft, dy = b[1] - r.offsetTop;
          if (!dx && !dy) return;
          r.style.transition = 'none'; r.style.transform = `translate(${dx}px,${dy}px)`;
          requestAnimationFrame(() => { r.style.transition = 'transform .2s cubic-bezier(.3,0,.2,1)'; r.style.transform = ''; });
        });
      }
      if (this.dragRow) this.placeDragRow();
    }
    rowDown(id, e) {
      e.preventDefault();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
      const row = this.rows.get(id);
      const lr = this.$.list.getBoundingClientRect();
      this.dragRow = { id, row, offX: e.clientX - lr.left - row.offsetLeft, offY: e.clientY - lr.top - row.offsetTop, x: e.clientX, y: e.clientY };
      row.classList.add('drag');
    }
    rowMove(e) {
      const d = this.dragRow; if (!d) return;
      d.x = e.clientX; d.y = e.clientY;
      const lr = this.$.list.getBoundingClientRect(), vert = !this.narrow;
      const cur = vert ? d.y - lr.top - d.offY + d.row.offsetHeight / 2 : d.x - lr.left - d.offX + d.row.offsetWidth / 2;
      let to = 0, bd = 1e9;
      this._sel.forEach((id, k) => {
        const r = this.rows.get(id);
        const c = vert ? r.offsetTop + r.offsetHeight / 2 : r.offsetLeft + r.offsetWidth / 2;
        if (Math.abs(c - cur) < bd) { bd = Math.abs(c - cur); to = k; }
      });
      const from = this._sel.indexOf(d.id);
      if (to !== from) {
        const a = this._sel.slice(); a.splice(from, 1); a.splice(to, 0, d.id); this._sel = a;
        this.renderList(true); this.applyCardClasses();
      } else this.placeDragRow();
    }
    placeDragRow() {
      const d = this.dragRow; if (!d) return;
      const lr = this.$.list.getBoundingClientRect();
      const tx = this.narrow ? d.x - lr.left - d.offX - d.row.offsetLeft : 0;
      const ty = this.narrow ? 0 : d.y - lr.top - d.offY - d.row.offsetTop;
      d.row.style.transition = 'none';
      d.row.style.transform = `translate(${tx}px,${ty}px) scale(1.03)`;
    }
    rowUp() {
      const d = this.dragRow; if (!d) return;
      this.dragRow = null;
      d.row.classList.remove('drag');
      d.row.style.transition = 'transform .2s cubic-bezier(.3,0,.2,1)';
      d.row.style.transform = '';
      this.afterSelChange(true);
    }

    /* ---------- ввод на сцене ---------- */
    bindStage() {
      const st = this.$.stage;
      st.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const now = performance.now();
        this.lastInteract = now; this.moved = false; this.pressHeld = false;
        if (this.anim && !(this.anim.z1 != null && this.anim.z1 < 0.5)) { this.anim = null; if (this.zoom > 0.5) this.snapped = false; }
        this.w = [0, 0, 0];
        this.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: now };
        try { st.setPointerCapture(e.pointerId); } catch (_) {}
        if (this.onFocused(e)) { this.holdStart = now; this.holdRemove = this._sel.includes(this.slots[this.focused].item.id); }
      });
      st.addEventListener('pointermove', (e) => {
        const d = this.drag; if (!d) return;
        const now = performance.now();
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        d.x = e.clientX; d.y = e.clientY;
        if (!this.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) {
          this.moved = true; this.holdStart = 0; this.hold = 0; this.snapped = false; st.classList.add('grabbing');
        }
        if (!this.moved) return;
        const dist = Math.hypot(dx, dy); if (!dist) return;
        const ang = dist / (this.R * this.s * (1 + 2 * this.zoom));
        const axis = [-dy / dist, dx / dist, 0];
        this.q = qNorm(qMul(qAxis(axis, ang), this.q));
        const frames = Math.max(1, (now - d.t) / 16.67);
        this.w = axis.map((v) => v * ang / frames);
        d.t = now; this.dirty = true;
      });
      const up = (e) => {
        const d = this.drag; if (!d) return;
        this.drag = null; st.classList.remove('grabbing');
        if (performance.now() - d.t > 90) this.w = [0, 0, 0];
        const wasHold = this.pressHeld;
        this.holdStart = 0; this.hold = 0;
        this.lastInteract = performance.now();
        if (this.moved) { if (this.zoom > 0.5) this.snapped = false; return; }
        if (wasHold || e.type === 'pointercancel') return;
        // клик
        const i = this.slotAt(e), zoomed = this.zoomTarget() > 0.5;
        if (zoomed && i != null && i === this.focused) return;
        if (i != null) this.focusSlot(i, 1);
        else if (zoomed) this.zoomOut();
      };
      st.addEventListener('pointerup', up);
      st.addEventListener('pointercancel', up);
      st.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (Math.abs(e.deltaY) < 2) return;
        const now = performance.now();
        if (now - this.wheelT < 450) return;
        this.wheelT = now; this.lastInteract = now;
        if (e.deltaY < 0) { if (this.zoomTarget() < 0.5) this.focusSlot(this.frontmost(), 1); }
        else this.zoomOut();
      }, { passive: false });
      st.addEventListener('keydown', (e) => {
        const step = 0.18, k = e.key;
        const rot = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[k];
        this.lastInteract = performance.now();
        if (rot) {
          e.preventDefault();
          if (this.zoomTarget() > 0.5 && this.focused != null) {
            // в приближении стрелки переводят фокус на соседнюю карточку
            const p0 = this.project(this.focused); let best = null, bd = 1e9;
            this.slots.forEach((_, i) => {
              if (i === this.focused) return;
              const p = this.project(i); if (p.vz < 0.5) return;
              const dx = p.x - p0.x, dy = p.y - p0.y;
              const along = rot[1] ? dx * rot[1] : dy * rot[0], side = rot[1] ? Math.abs(dy) : Math.abs(dx);
              if (along <= 10) return;
              const score = along + side * 2;
              if (score < bd) { bd = score; best = i; }
            });
            if (best != null) this.focusSlot(best, 1);
          } else {
            this.q = qNorm(qMul(qAxis([rot[0], rot[1], 0], step), this.q)); this.dirty = true;
          }
        } else if (k === 'Enter' || k === ' ') {
          e.preventDefault();
          if (this.zoomTarget() < 0.5) this.focusSlot(this.frontmost(), 1); else this.toggleSelect();
        } else if (k === 'Escape' || k === 'Backspace') {
          if (this.zoomTarget() > 0.5) { e.preventDefault(); this.zoomOut(); }
        }
      });
    }

    /* ---------- проектировка: построение ---------- */
    fmtDate(iso) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return '';
      return +m[3] + ' ' + this._labels.months[+m[2] - 1];
    }
    buildPlan() {
      const $ = this.$, L = this._labels, ps = this.planState, NS = 'http://www.w3.org/2000/svg';
      if ($.plan) $.plan.remove();
      const plan = el('div', 'plan'); $.plan = plan;
      const svg = document.createElementNS(NS, 'svg');
      const mk = (tag, attrs, parent = svg) => { const n = document.createElementNS(NS, tag); let css = ''; for (const k in attrs) { const v = String(attrs[k]); if (k !== 'style' && v.includes('var(')) css += `${k}:${v};`; else if (k === 'style') css += v + ';'; else n.setAttribute(k, v); } if (css) n.setAttribute('style', css); parent.append(n); return n; };
      const defs = mk('defs', {});
      const rg = mk('radialGradient', { id: 'pgG', cx: '38%', cy: '32%', r: '75%' }, defs);
      mk('stop', { offset: '0', 'stop-color': '#22304d' }, rg); mk('stop', { offset: '.65', 'stop-color': '#0d1424' }, rg); mk('stop', { offset: '1', 'stop-color': '#070a12' }, rg);
      const sg = mk('linearGradient', { id: 'pgS', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
      mk('stop', { offset: '0', 'stop-color': 'var(--pg-accent)', 'stop-opacity': '0' }, sg);
      mk('stop', { offset: '.85', 'stop-color': 'var(--pg-accent)', 'stop-opacity': '.22' }, sg);
      mk('stop', { offset: '1', 'stop-color': 'var(--pg-accent)', 'stop-opacity': '.65' }, sg);
      const cp = mk('clipPath', { id: 'pgC' }, defs); const cpc = mk('circle', {}, cp);
      const g = mk('g', {});
      const P_ = {
        halo: mk('circle', { fill: 'none', stroke: 'var(--pg-accent)', 'stroke-opacity': '.035' }, g),
        base: mk('circle', { fill: 'url(#pgG)', stroke: 'var(--pg-accent)', 'stroke-opacity': '.35', 'stroke-width': '1' }, g),
        back: mk('path', { fill: 'none', stroke: 'var(--pg-accent)', 'stroke-opacity': '.10', 'stroke-width': '1' }, g),
        front: mk('path', { fill: 'none', stroke: 'var(--pg-accent)', 'stroke-opacity': '.42', 'stroke-width': '1.1', 'stroke-linecap': 'round' }, g),
        scan: mk('rect', { fill: 'url(#pgS)', 'clip-path': 'url(#pgC)' }, g),
        ringBg: mk('circle', { fill: 'none', stroke: 'var(--pg-text)', 'stroke-opacity': '.08', 'stroke-width': '2' }, g),
        ring: mk('circle', { fill: 'none', stroke: 'var(--pg-accent)', 'stroke-width': '3', 'stroke-linecap': 'round', style: 'filter:drop-shadow(0 0 6px var(--pg-accent))' }, g),
        beams: mk('g', { fill: 'none', stroke: 'var(--pg-accent)', 'stroke-linecap': 'round' }, g),
        pins: mk('g', { fill: 'var(--pg-accent)' }, g),
        spark: mk('circle', { fill: 'var(--pg-accent)', style: 'filter:drop-shadow(0 0 10px var(--pg-accent))' }, g)
      };
      P_.cpc = cpc;
      plan.append(svg);
      const center = el('div', 'pcenter');
      const k = el('div', 'k', L.planning), pct = el('div', 'pct', '0%'), d = el('div', 'd');
      const o = ps.opts, s1 = this.fmtDate(o.start), s2 = this.fmtDate(o.end);
      const nights = o.nights || (o.start && o.end ? Math.round((new Date(o.end) - new Date(o.start)) / 864e5) : 0);
      d.textContent = s1 && s2 ? `${s1} → ${s2}${nights > 0 ? ' · ' + L.nights(nights) : ''}` : '';
      center.append(k, pct, d);
      plan.append(center);
      // карточки на орбите: стартуют из миниатюр панели
      const host = this.getBoundingClientRect();
      const ids = this._sel.length ? this._sel.slice(0, 10) : [];
      const thumbs = ids.map((id, i) => {
        const it = this.byId.get(id), main = i < this.mainCount;
        const t = el('div', 'pthumb' + (main ? ' main' : ''));
        this.fillMedia(t, it);
        const b = el('span', 'badge', main ? String(i + 1) : '+'); t.append(b);
        const row = this.rows.get(id), th = row && row.querySelector('.thumb');
        const r = th ? th.getBoundingClientRect() : null;
        const from = r && r.width ? { x: r.left - host.left + r.width / 2, y: r.top - host.top + r.height / 2, w: r.width }
          : { x: this.cx, y: this.cy, w: 10 };
        plan.append(t);
        return { el: t, from, main, lat: ((hue(id) % 90) - 45) * Math.PI / 180, lon: i / Math.max(1, ids.length) * Math.PI * 2 + 0.4 };
      });
      const result = el('div', 'result');
      const chk = document.createElementNS(NS, 'svg'); chk.setAttribute('width', '64'); chk.setAttribute('height', '64'); chk.setAttribute('viewBox', '0 0 64 64');
      const cc = mk('circle', { cx: '32', cy: '32', r: '29', fill: 'none', stroke: 'var(--pg-accent)', 'stroke-width': '2', 'stroke-dasharray': '183', 'stroke-dashoffset': '183', style: 'transition:stroke-dashoffset .6s cubic-bezier(.3,0,.2,1)' }, chk);
      const cm = mk('path', { d: 'M20 33l8 8 16-17', fill: 'none', stroke: 'var(--pg-accent)', 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': '40', 'stroke-dashoffset': '40', style: 'transition:stroke-dashoffset .45s .35s cubic-bezier(.3,0,.2,1)' }, chk);
      const h3 = el('h3', null, L.planned), rd = el('div', 'd', d.textContent);
      const picks = el('div', 'picks');
      ids.forEach((id, i) => { const p = el('span', 'pk' + (i < this.mainCount ? ' main' : '')); this.fillMedia(p, this.byId.get(id)); picks.append(p); });
      const again = el('button', 'again', L.edit); again.type = 'button';
      again.addEventListener('click', () => this.resetPlanning());
      result.append(chk, h3, rd);
      if (ids.length) result.append(picks);
      result.append(again);
      plan.append(result);
      this.$.root.append(plan);
      this.planEls = { svg, P: P_, center, pct, thumbs, result, cc, cm };
    }

    /* ---------- проектировка: кадр ---------- */
    planFrame(now) {
      const ps = this.planState, E = this.planEls; if (!ps || !E) return;
      const t = now - ps.t0, D = ps.D;
      const IN = 520, OUT = 620, T_END = IN + D + OUT;
      const cl = (v) => Math.max(0, Math.min(1, v));
      const eo = (v) => 1 - Math.pow(1 - cl(v), 3);
      const eio = (v) => ease(cl(v));
      const W = this.W, H = this.H, cx = this.cx, cy = this.cy;
      E.svg.setAttribute('width', W); E.svg.setAttribute('height', H); E.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const G0 = Math.min(W * (this.narrow ? 0.3 : 0.2), H * 0.24, 190);
      // 1) планета растворяется
      const a = eio(t / IN);
      const st = this.$.stage;
      st.style.opacity = String(1 - a);
      st.style.transform = `scale(${1 + 0.18 * a})`;
      st.style.filter = a > 0.01 ? `blur(${(a * 8).toFixed(1)}px)` : '';
      // 2) глобус собирается, 3) прогресс, 4) схлопывание
      const appear = eo((t - 220) / 620);
      const prog = eio((t - IN) / D);
      const out = eio((t - IN - D) / (OUT * 0.75));
      const G = G0 * (0.55 + 0.45 * appear) * (1 - 0.75 * out);
      const vis = appear * (1 - out);
      const rot = t * 0.0011, tilt = 0.38;
      const ct = Math.cos(tilt), stl = Math.sin(tilt);
      const proj = (lat, lon) => {
        const x = Math.cos(lat) * Math.sin(lon + rot), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon + rot);
        return { x: cx + G * x, y: cy - G * (y * ct - z * stl), z: y * stl + z * ct };
      };
      let front = '', back = '';
      const line = (pts) => {
        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[i - 1], p1 = pts[i], seg = `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}L${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
          if (p0.z + p1.z > 0) front += seg; else back += seg;
        }
      };
      // меридианы проявляются по очереди
      const nM = 9;
      for (let m = 0; m < nM; m++) {
        const show = cl(appear * 1.6 - m / nM * 0.6); if (show <= 0) continue;
        const pts = []; const steps = 28, lim = Math.PI / 2 * show;
        for (let i = 0; i <= steps; i++) pts.push(proj(-lim + (2 * lim) * i / steps, m / nM * Math.PI * 2));
        line(pts);
      }
      [-60, -30, 0, 30, 60].forEach((dg, j) => {
        const show = cl(appear * 1.6 - j * 0.12); if (show <= 0) return;
        const lat = dg * Math.PI / 180, pts = [], steps = 40;
        for (let i = 0; i <= steps; i++) pts.push(proj(lat, i / steps * Math.PI * 2 * show));
        line(pts);
      });
      const P_ = E.P;
      P_.front.setAttribute('d', front); P_.back.setAttribute('d', back);
      P_.front.setAttribute('opacity', vis); P_.back.setAttribute('opacity', vis);
      for (const n of [P_.base, P_.cpc]) { n.setAttribute('cx', cx); n.setAttribute('cy', cy); n.setAttribute('r', Math.max(0, G)); }
      P_.base.setAttribute('opacity', vis);
      P_.halo.setAttribute('cx', cx); P_.halo.setAttribute('cy', cy); P_.halo.setAttribute('r', G * 1.55);
      P_.halo.setAttribute('stroke-width', G * 0.35); P_.halo.setAttribute('opacity', vis * (0.55 + 0.45 * Math.sin(t / 260)));
      // сканирующая полоса
      const scanY = cy - G + ((t * 0.0016) % 1) * 2.4 * G;
      P_.scan.setAttribute('x', cx - G); P_.scan.setAttribute('width', 2 * G);
      P_.scan.setAttribute('y', scanY - G * 0.5); P_.scan.setAttribute('height', G * 0.5);
      P_.scan.setAttribute('opacity', vis * (prog > 0 ? 1 : appear));
      // кольцо прогресса
      const rr = G + 18 * (this.narrow ? 0.7 : 1), circ = 2 * Math.PI * rr;
      for (const n of [P_.ring, P_.ringBg]) { n.setAttribute('cx', cx); n.setAttribute('cy', cy); n.setAttribute('r', rr); }
      P_.ring.setAttribute('stroke-dasharray', `${circ} ${circ}`);
      P_.ring.setAttribute('stroke-dashoffset', circ * (1 - prog));
      P_.ring.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
      const flash = cl((t - IN - D) / 220) * (1 - cl((t - IN - D - 220) / 300));
      P_.ring.setAttribute('stroke-width', 3 + flash * 5);
      P_.ring.setAttribute('opacity', vis + flash);
      P_.ringBg.setAttribute('opacity', vis);
      // искра на конце кольца
      const ang = -Math.PI / 2 + prog * Math.PI * 2;
      P_.spark.setAttribute('cx', cx + rr * Math.cos(ang)); P_.spark.setAttribute('cy', cy + rr * Math.sin(ang));
      P_.spark.setAttribute('r', prog > 0 && prog < 1 ? 3.5 : 0); P_.spark.setAttribute('opacity', vis);
      // центр: проценты
      E.center.style.left = cx + 'px'; E.center.style.top = cy + 'px';
      E.center.style.opacity = String(cl((t - IN * 0.7) / 300) * (1 - out));
      E.pct.style.fontSize = Math.round(G0 * 0.36) + 'px';
      E.pct.textContent = Math.round(prog * 100) + '%';
      // карточки на орбите + лучи-проекции к точкам на глобусе
      const n = E.thumbs.length, orbit = G0 + (this.narrow ? 54 : 96);
      let beams = '', pins = '';
      E.thumbs.forEach((th, i) => {
        const size = (th.main ? 64 : 48) * (this.narrow ? 0.8 : 1);
        const oa = -Math.PI / 2 + i / Math.max(1, n) * Math.PI * 2 + t * 0.00035;
        const tx = cx + orbit * Math.cos(oa), ty = cy + orbit * Math.sin(oa) * 0.86;
        const fly = eo((t - i * 45) / (IN + 260));
        const gather = eio((t - IN - D - 80) / (OUT * 0.6));
        let x = th.from.x + (tx - th.from.x) * fly, y = th.from.y + (ty - th.from.y) * fly;
        let w = th.from.w + (size - th.from.w) * fly;
        x += (cx - x) * gather; y += (cy - y) * gather; w *= 1 - 0.7 * gather;
        const bob = Math.sin(t / 380 + i) * 3 * (1 - gather);
        th.el.style.width = th.el.style.height = w.toFixed(1) + 'px';
        th.el.style.transform = `translate(${(x - w / 2).toFixed(1)}px,${(y - w / 2 + bob).toFixed(1)}px)`;
        th.el.style.opacity = String(cl(fly * 3) * (1 - gather));
        // луч к точке на глобусе: появляется по мере прогресса
        const p = proj(th.lat, th.lon), on = cl(prog * (n + 1) - i) * (1 - out);
        if (on > 0) {
          const ex = x + (p.x - x) * on, ey = y + (p.y - y) * on;
          const mx = (x + ex) / 2 + (cy - (y + ey) / 2) * 0.12, my = (y + ey) / 2 - (cx - (x + ex) / 2) * 0.12;
          beams += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" stroke-opacity="${(0.25 + 0.5 * (p.z > 0 ? 1 : 0.3)) * on}" stroke-width="${th.main ? 1.6 : 1}" stroke-dasharray="${th.main ? 'none' : '3 4'}"/>`;
          if (on >= 1) pins += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(th.main ? 4 : 3) * (p.z > 0 ? 1 : 0.6)}" opacity="${p.z > 0 ? 1 : 0.35}"/>`
            + `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(4 + ((t / 7 + i * 60) % 120) / 10).toFixed(1)}" fill="none" style="stroke:var(--pg-accent)" stroke-opacity="${(0.5 * (1 - ((t / 7 + i * 60) % 120) / 120) * (p.z > 0 ? 1 : 0.3)).toFixed(2)}"/>`;
        }
      });
      P_.beams.innerHTML = beams; P_.pins.innerHTML = pins;
      // 5) итог
      if (t >= T_END - 140 && !ps.done) {
        ps.done = true;
        const detail = { start: ps.opts.start || null, end: ps.opts.end || null, ids: this._sel.slice(),
          main: this._sel.slice(0, this.mainCount).map((id) => this.byId.get(id)), extra: this._sel.slice(this.mainCount).map((id) => this.byId.get(id)) };
        if (ps.showResult) {
          E.result.style.transition = 'opacity .45s, transform .6s cubic-bezier(.2,.8,.2,1)';
          E.result.style.transform = 'translate(-50%,-46%)';
          requestAnimationFrame(() => { E.result.style.opacity = '1'; E.result.style.transform = 'translate(-50%,-50%)'; E.cc.style.strokeDashoffset = '0'; E.cm.style.strokeDashoffset = '0'; });
        }
        this.dispatchEvent(new CustomEvent('planningdone', { detail, bubbles: true, composed: true }));
        ps.resolve(detail);
      }
      if (t >= T_END) ps.finished = true;
    }

    /* ---------- кадр ---------- */
    loop(now) {
      if (!this.alive) return;
      const dt = Math.min(48, now - (this.lastT || now)); this.lastT = now;
      let dirty = this.dirty; this.dirty = false;
      if (this.anim) {
        const a = this.anim, t = Math.min(1, (now - a.t0) / a.dur), e = ease(t);
        this.q = qSlerp(a.q0, a.q1, e);
        if (a.z1 != null) this.zoom = a.z0 + (a.z1 - a.z0) * e;
        if (t >= 1) { this.anim = null; this.applyCardClasses(); this.renderDesc(); }
        dirty = true;
      } else if (!this.drag) {
        const sp = Math.hypot(...this.w);
        if (sp > 0.00015) {
          const k = dt / 16.67;
          this.q = qNorm(qMul(qAxis(this.w.map((v) => v / sp), sp * k), this.q));
          const decay = Math.pow(this.zoom > 0.5 ? 0.88 : 0.955, k);
          this.w = this.w.map((v) => v * decay);
          dirty = true;
        } else if (this.zoom > 0.5 && !this.snapped && this.slots.length) {
          this.focusSlot(this.frontmost(), 1);
        } else if (this.zoom < 0.01 && !this.hasAttribute('no-idle') && now - this.lastInteract > 2500) {
          this.q = qNorm(qMul(qAxis([0.25, 0.97, 0], 0.0012 * dt / 16.67), this.q));
          dirty = true;
        }
      }
      // подъём карточки в фокусе: вверх плавно, вниз быстрее
      const want = this.zoomTarget() > 0.5 ? this.focused : null;
      for (let i = 0; i < this.slots.length; i++) {
        const sl = this.slots[i], tgt = i === want ? 1 : 0;
        if (sl.pop === tgt) continue;
        let p = sl.pop + (tgt - sl.pop) * (1 - Math.exp(-dt / (tgt > sl.pop ? 150 : 70)));
        if (Math.abs(p - tgt) < 0.002) p = tgt;
        sl.pop = p; dirty = true;
      }
      if (this.holdStart) {
        this.hold = Math.min(1, (now - this.holdStart) / this.holdMs);
        if (this.hold >= 1) { this.holdStart = 0; this.hold = 0; this.pressHeld = true; this.toggleSelect(); }
        dirty = true;
      }
      if (this.planState && !this.planState.finished) this.planFrame(now);
      if (dirty) this.draw();
      this.raf = requestAnimationFrame((t) => this.loop(t));
    }
    draw() {
      const $ = this.$, s = this.s, z = this.zoom;
      $.stage.style.perspective = P * s + 'px';
      $.stage.style.perspectiveOrigin = `${this.cx}px ${this.cy}px`;
      $.sphere.style.left = this.cx + 'px'; $.sphere.style.top = this.cy + 'px';
      $.sphere.style.transform = `translateZ(${(this.tz(z) * s).toFixed(2)}px) scale3d(${s},${s},${s}) ${m3d(qMat(this.q), [0, 0, 0])}`;
      const vr = (this.R + 45) * s;
      Object.assign($.vig.style, { left: this.cx - vr + 'px', top: this.cy - vr + 'px', width: vr * 2 + 'px', height: vr * 2 + 'px', opacity: (1 - z).toFixed(3) });
      for (const sl of this.slots) {
        if (sl.pop === sl.popShown) continue;
        sl.popShown = sl.pop;
        const r = this.R + POP * sl.pop;
        sl.node.style.transform = m3d(sl.L, [sl.nrm[0] * r, sl.nrm[1] * r, sl.nrm[2] * r], 1 + POP_GROW * sl.pop);
        sl.node.style.zIndex = sl.pop > 0.001 ? '2' : '';
      }
      // кольцо удержания
      const f = this.focused != null ? this.slots[this.focused] : null;
      if (this.hold > 0 && f) {
        if (!this.ringEl) { this.ringEl = el('span', 'ring'); this.fillEl = el('span', 'fillp'); }
        if (this.ringEl.parentNode !== f.node) f.node.append(this.fillEl, this.ringEl);
        const col = this.holdRemove ? 'var(--pg-danger)' : 'var(--pg-accent)';
        this.ringEl.style.background = `conic-gradient(${col} ${(this.hold * 360).toFixed(1)}deg, rgba(255,255,255,.18) 0)`;
        this.fillEl.style.background = col; this.fillEl.style.opacity = (this.hold * 0.22).toFixed(3);
      } else if (this.ringEl && this.ringEl.parentNode) { this.ringEl.remove(); this.fillEl.remove(); }
      // подпись под карточкой
      if (f && z > 0.5) {
        const p = this.project(this.focused);
        $.caption.style.left = this.cx + 'px'; $.caption.style.top = p.y + p.half + 14 + 'px';
        $.caption.style.opacity = Math.max(0, z * 2 - 1).toFixed(3);
        $.caption.style.display = this.narrow ? 'none' : '';
      }
    }
  }

  customElements.define('planet-gallery', PlanetGallery);
})();
