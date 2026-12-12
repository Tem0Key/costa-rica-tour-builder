/*!
 * <compass-date-picker> — выбор дат заезда/выезда в виде «игрового компаса».
 * Без зависимостей. Подключение: <script src="compass-date-picker.js" defer></script>
 *
 * Атрибуты (необязательные):
 *   start="2027-01-12"   — начальная дата заезда (по умолчанию завтра)
 *   end="2027-01-19"     — начальная дата выезда (по умолчанию заезд +1 день)
 *   min="2026-12-11"     — самая ранняя дата заезда (по умолчанию сегодня)
 *   no-fonts             — не подгружать Google Fonts (если шрифты уже есть на сайте)
 *
 * События:
 *   change  — detail: { start, end, nights, step }   (после каждого изменения)
 *   confirm — detail: { start, end, nights }          (обе даты подтверждены галочкой)
 *
 * Свойства/методы:
 *   el.value  -> { start, end, nights, step }   (даты в формате YYYY-MM-DD)
 *   el.reset()
 */
(function () {
  if (customElements.get('compass-date-picker')) return;

  const DAY_PX = 22;      // расстояние между днями на шкале
  const MONTH_PX = 34;    // расстояние между месяцами в режиме «МЕС»
  const WHEEL_STEP = 40;  // сколько «прокрутки» колеса = 1 шаг
  const MON_UP = ['ЯНВ','ФЕВ','МАР','АПР','МАЙ','ИЮН','ИЮЛ','АВГ','СЕН','ОКТ','НОЯ','ДЕК'];
  const MON_SHORT = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  const MON_GEN = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
  const WD = ['вс','пн','вт','ср','чт','пт','сб'];

  const FONT_URL = 'https://fonts.googleapis.com/css2?family=Russo+One&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;700&display=swap';

  const CAL_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';

  const TEMPLATE = `
<style>
:host{
  --cdp-a:#F2B544; --cdp-b:#5FD3C6;
  --cdp-bg:#0B0E13; --cdp-surface:#121722; --cdp-surface-active:#161C28;
  --cdp-border:#222A38; --cdp-line:#2A3344;
  --cdp-text:#E8ECF2; --cdp-muted:#8A94A6; --cdp-tick:#5B6578; --cdp-weekend:#C98B8B;
  --cdp-radius:10px;
  --cdp-font:Inter,system-ui,sans-serif;
  --cdp-mono:'JetBrains Mono',ui-monospace,monospace;
  --cdp-display:'Russo One',system-ui,sans-serif;
  display:block; min-width:280px;
}
*{box-sizing:border-box}
.root{--acc:var(--cdp-a);background:var(--cdp-bg);color:var(--cdp-text);font-family:var(--cdp-font);padding:12px;display:flex;flex-direction:column;gap:8px;user-select:none;-webkit-user-select:none;border-radius:calc(var(--cdp-radius) + 4px)}
.root.b{--acc:var(--cdp-b)}
.tabs{display:flex;align-items:center;gap:6px}
.tab{flex:1;min-width:0;height:40px;padding:4px 8px 4px 10px;border-radius:var(--cdp-radius);border:1px solid var(--cdp-border);background:var(--cdp-surface);display:flex;align-items:center;justify-content:space-between;gap:6px;cursor:pointer;text-align:left;color:var(--cdp-muted);font:inherit;transition:border-color .3s,background .3s,opacity .3s,color .3s}
.tab:disabled{opacity:.55;cursor:default}
.tab.active{background:var(--cdp-surface-active)}
.tab[data-t=A].active{border-color:var(--cdp-a)}
.tab[data-t=B].active{border-color:var(--cdp-b)}
.tab.active.zoom{color:var(--acc)}
.tab:focus-visible,.ok:focus-visible,.dial:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.txt{display:flex;flex-direction:column;gap:2px;min-width:0;overflow:hidden}
.lbl{font-family:var(--cdp-mono);font-size:8px;font-weight:700;letter-spacing:.16em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tab[data-t=A] .lbl{color:var(--cdp-a)} .tab[data-t=B] .lbl{color:var(--cdp-b)}
.date{font-size:13px;font-weight:500;color:var(--cdp-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.date.empty{color:var(--cdp-tick)}
.sep{flex:none;color:var(--cdp-tick)}
.row{display:flex;align-items:center;gap:8px}
.dial{position:relative;flex:1;min-width:0;height:52px;cursor:grab;touch-action:pan-y}
.dial.dragging{cursor:grabbing}
.strip{position:absolute;inset:0;overflow:hidden;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 18%,#000 82%,transparent 100%);
  mask-image:linear-gradient(90deg,transparent 0,#000 18%,#000 82%,transparent 100%)}
.line{position:absolute;left:0;right:0;top:20px;height:1px;background:var(--cdp-line)}
.ticks>div{position:absolute;text-align:center;white-space:nowrap}
.tl{top:2px;width:50px;font-family:var(--cdp-display);font-size:10px;letter-spacing:.06em}
.tk{width:2px;border-radius:1px}
.tn{font-family:var(--cdp-mono)}
.head{position:absolute;left:50%;top:10px;transform:translateX(-50%);width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid var(--acc);transition:border-top-color .3s}
.needle{position:absolute;left:50%;top:16px;height:16px;width:2px;margin-left:-1px;background:var(--acc);border-radius:1px;box-shadow:0 0 8px var(--acc);transition:background .3s,box-shadow .3s}
.ok{flex:none;width:36px;height:36px;padding:0;border-radius:var(--cdp-radius);border:1px solid var(--cdp-line);background:var(--cdp-surface);color:var(--cdp-muted);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:border-color .3s,background .3s,color .3s}
.ok:hover{background:var(--cdp-surface-active)}
.ok.done{border-color:color-mix(in srgb,var(--cdp-b) 45%,var(--cdp-line));color:var(--cdp-b)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
</style>
<div class="root" part="root">
  <div class="tabs">
    <button class="tab" data-t="A" type="button">
      <span class="txt"><span class="lbl">● ЗАЕЗД<span class="zt"></span></span><span class="date"></span></span>${CAL_ICON}
    </button>
    <svg class="sep" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    <button class="tab" data-t="B" type="button">
      <span class="txt"><span class="lbl">● ВЫЕЗД · <span class="nights"></span><span class="zt"></span></span><span class="date"></span></span>${CAL_ICON}
    </button>
  </div>
  <div class="row">
    <div class="dial" tabindex="0" role="slider" aria-orientation="horizontal">
      <div class="strip"><div class="line"></div><div class="ticks"></div></div>
      <div class="head"></div><div class="needle"></div>
    </div>
    <button class="ok" type="button"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
  </div>
  <div class="sr" aria-live="polite"></div>
</div>`;

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseIso = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const nightsWord = (n) => {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return n + ' ночь';
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return n + ' ночи';
    return n + ' ночей';
  };

  class CompassDatePicker extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' }).innerHTML = TEMPLATE;
      const $ = (s) => this.shadowRoot.querySelector(s);
      this.$ = {
        root: $('.root'), tabA: $('.tab[data-t=A]'), tabB: $('.tab[data-t=B]'),
        dial: $('.dial'), strip: $('.strip'), ticks: $('.ticks'), ok: $('.ok'),
        live: $('.sr'), nights: $('.nights')
      };
      this.tw = {};
      this.drag = null;
      this.wheelAcc = 0;
      this.width = 300;
    }

    /* ---------- жизненный цикл ---------- */
    connectedCallback() {
      if (!this.hasAttribute('no-fonts') && !document.querySelector('link[data-cdp-fonts]')) {
        const l = document.createElement('link');
        l.rel = 'stylesheet'; l.href = FONT_URL; l.dataset.cdpFonts = '';
        document.head.appendChild(l);
      }
      if (!this._init) { this._init = true; this.bind(); }
      this.reset();
      this.ro = new ResizeObserver(() => { this.width = this.$.dial.clientWidth || 300; this.render(); });
      this.ro.observe(this.$.dial);
    }
    disconnectedCallback() {
      if (this.ro) this.ro.disconnect();
      Object.values(this.tw).forEach(cancelAnimationFrame);
    }

    reset() {
      const t = new Date();
      const min = parseIso(this.getAttribute('min'));
      this.today = min || new Date(t.getFullYear(), t.getMonth(), t.getDate());
      const s = parseIso(this.getAttribute('start'));
      const e = parseIso(this.getAttribute('end'));
      const start = s ? Math.max(0, this.absOf(s)) : 1;
      const endAbs = e ? this.absOf(e) : NaN;
      this.st = {
        step: 'A', start,
        nights: endAbs > start ? endAbs - start : 1,
        endSet: endAbs > start,
        zoom: false, drag: 0, animOff: 0, fade: 1
      };
      this.render();
    }

    get value() {
      const s = this.st;
      return {
        start: iso(this.dateAt(s.start)),
        end: s.endSet ? iso(this.dateAt(s.start + s.nights)) : null,
        nights: s.endSet ? s.nights : null,
        step: s.step
      };
    }

    /* ---------- даты ---------- */
    dateAt(k) { const d = new Date(this.today); d.setDate(d.getDate() + k); return d; }
    absOf(d) { return Math.round((d - this.today) / 864e5); }
    monthIdx(d) { return (d.getFullYear() - this.today.getFullYear()) * 12 + d.getMonth() - this.today.getMonth(); }
    fmt(d) {
      const y = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
      return WD[d.getDay()] + ', ' + d.getDate() + ' ' + MON_GEN[d.getMonth()] + y;
    }
    target() { const s = this.st; return s.step === 'A' ? s.start : s.start + s.nights; }
    minAbs() { return this.st.step === 'A' ? 0 : this.st.start + 1; }

    set(patch, emit) {
      Object.assign(this.st, patch);
      this.render();
      if (emit) this.emit('change');
    }
    emit(type) {
      this.dispatchEvent(new CustomEvent(type, { detail: this.value, bubbles: true, composed: true }));
    }
    setAbs(abs) {
      const s = this.st, a = Math.max(this.minAbs(), abs);
      if (s.step === 'A') this.set({ start: a }, true);
      else this.set({ nights: a - s.start, endSet: true, step: 'B' }, true);
    }
    setMonth(mi) {
      const cur = this.dateAt(this.target());
      const base = new Date(this.today.getFullYear(), this.today.getMonth() + mi, 1);
      const len = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
      base.setDate(Math.min(cur.getDate(), len));
      this.setAbs(this.absOf(base));
    }
    shift(n) {
      if (this.st.zoom) this.setMonth(this.monthIdx(this.dateAt(this.target())) + n);
      else this.setAbs(this.target() + n);
    }

    /* ---------- анимация ---------- */
    tween(key, from, to, ms) {
      cancelAnimationFrame(this.tw[key]);
      const t0 = performance.now();
      this.st[key] = from; this.render();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
        this.st[key] = from + (to - from) * e; this.render();
        if (p < 1) this.tw[key] = requestAnimationFrame(step);
      };
      this.tw[key] = requestAnimationFrame(step);
    }
    goStep(step, zoom) {
      const from = this.target();
      const next = step === 'A' ? this.st.start : this.st.start + this.st.nights;
      Object.assign(this.st, { step, zoom: !!zoom, drag: 0 });
      if (from !== next) this.tween('animOff', from - next, 0, 420);
      this.tween('fade', 0.35, 1, 300);
    }
    toggleZoom() {
      cancelAnimationFrame(this.tw.animOff);
      Object.assign(this.st, { zoom: !this.st.zoom, drag: 0, animOff: 0 });
      this.tween('fade', 0, 1, 260);
    }
    confirm() {
      const s = this.st;
      if (s.zoom) return this.toggleZoom();
      if (s.step === 'A') { s.endSet = true; this.goStep('B', false); this.emit('change'); }
      else if (s.step === 'B') { this.set({ step: 'done' }); this.emit('confirm'); }
    }

    /* ---------- события ---------- */
    bind() {
      const { dial, tabA, tabB, ok } = this.$;

      dial.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        cancelAnimationFrame(this.tw.animOff); this.st.animOff = 0;
        this.drag = { x: e.clientX };
        dial.classList.add('dragging');
        dial.setPointerCapture(e.pointerId);
      });
      dial.addEventListener('pointermove', (e) => {
        if (!this.drag) return;
        this.st.drag = e.clientX - this.drag.x; this.render();
      });
      const end = () => {
        if (!this.drag) return;
        this.drag = null; dial.classList.remove('dragging');
        const s = this.st, tgt = this.target();
        if (s.zoom) this.setMonth(Math.round(this.monthIdx(this.dateAt(tgt)) - s.drag / MONTH_PX));
        else this.setAbs(Math.round(tgt - s.drag / DAY_PX));
        this.set({ drag: 0 });
      };
      dial.addEventListener('pointerup', end);
      dial.addEventListener('pointercancel', end);

      dial.addEventListener('wheel', (e) => {
        const v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (!v) return;
        e.preventDefault();
        this.wheelAcc += e.deltaMode === 1 ? v * 20 : v;
        while (Math.abs(this.wheelAcc) >= WHEEL_STEP) {
          const st = this.wheelAcc > 0 ? 1 : -1;
          this.wheelAcc -= st * WHEEL_STEP;
          this.shift(st);
        }
      }, { passive: false });

      dial.addEventListener('keydown', (e) => {
        const map = { ArrowLeft: -1, ArrowRight: 1, PageUp: -7, PageDown: 7 };
        if (e.key in map) { e.preventDefault(); this.shift(map[e.key]); }
        else if (e.key === 'Enter') { e.preventDefault(); this.confirm(); }
        else if (e.key === 'm' || e.key === 'ь') { this.toggleZoom(); }
      });

      tabA.addEventListener('click', () => {
        if (this.st.step === 'A') this.toggleZoom(); else this.goStep('A', false);
      });
      tabB.addEventListener('click', () => {
        const s = this.st;
        if (s.step === 'A') return;
        if (s.step === 'B') this.toggleZoom(); else this.goStep('B', true);
      });
      ok.addEventListener('click', () => this.confirm());
    }

    /* ---------- отрисовка ---------- */
    tickHtml(x, o, first, major, near, weekend, label, lc, num, w) {
      const h = first ? 14 : major ? 10 : 6;
      const tc = first ? 'var(--acc)' : near ? 'var(--cdp-text)' : 'var(--cdp-tick)';
      const nc = near ? 'var(--cdp-text)' : weekend ? 'var(--cdp-weekend)' : 'var(--cdp-muted)';
      let html = '';
      if (label) html += `<div class="tl" style="left:${x - 25}px;color:${lc};opacity:${o}">${label}</div>`;
      html += `<div class="tk" style="left:${x - 1}px;top:${first ? 16 : 20}px;height:${h}px;background:${tc};opacity:${o}"></div>`;
      html += `<div class="tn" style="left:${x - w / 2}px;width:${w}px;top:${near ? 32 : 34}px;font-size:${near ? 14 : 11}px;font-weight:${near ? 700 : 500};color:${nc};opacity:${o}">${num}</div>`;
      return html;
    }
    dayTicks(pos) {
      const s = this.st, C = this.width / 2, isB = s.step !== 'A';
      const half = Math.ceil(C / DAY_PX) + 1, minA = this.minAbs();
      let html = '';
      for (let k = Math.floor(pos) - half; k <= Math.ceil(pos) + half; k++) {
        const d = this.dateAt(k), x = C + (k - pos) * DAY_PX, dist = Math.abs(k - pos);
        let o = Math.max(0.15, 1 - dist / (half - 1));
        if (k < minA) o *= 0.3;
        const first = d.getDate() === 1, weekend = d.getDay() === 0 || d.getDay() === 6;
        const rel = k - s.start;
        const major = isB ? (rel > 0 && rel % 7 === 0) : d.getDay() === 1;
        let label = '', lc = 'var(--acc)';
        if (first) label = MON_UP[d.getMonth()] + (d.getMonth() === 0 ? ' ' + String(d.getFullYear()).slice(2) : '');
        else if (isB && major) { label = '+' + rel; lc = 'var(--cdp-muted)'; }
        else if (isB && rel === 0) { label = 'ЗАЕЗД'; lc = 'var(--cdp-a)'; }
        else if (!isB && k === this.absOf(new Date(new Date().setHours(0, 0, 0, 0)))) { label = 'СЕГ'; lc = 'var(--cdp-muted)'; }
        html += this.tickHtml(x, o.toFixed(3), first, major, dist < 0.5, weekend, label, lc, d.getDate(), DAY_PX);
      }
      return html;
    }
    monthTicks(pos) {
      const C = this.width / 2, half = Math.ceil(C / MONTH_PX) + 1;
      const minMi = this.monthIdx(this.dateAt(this.minAbs()));
      let html = '';
      for (let m = Math.floor(pos) - half; m <= Math.ceil(pos) + half; m++) {
        const d = new Date(this.today.getFullYear(), this.today.getMonth() + m, 1);
        const x = C + (m - pos) * MONTH_PX, dist = Math.abs(m - pos);
        let o = Math.max(0.15, 1 - dist / (half - 1));
        if (m < minMi) o *= 0.3;
        const jan = d.getMonth() === 0;
        html += this.tickHtml(x, o.toFixed(3), jan, d.getMonth() % 3 === 0, dist < 0.5, false,
          jan ? String(d.getFullYear()) : '', 'var(--acc)', MON_SHORT[d.getMonth()], MONTH_PX);
      }
      return html;
    }
    render() {
      if (!this.st) return;
      const s = this.st, $ = this.$;
      const isA = s.step === 'A', isB = s.step === 'B', done = s.step === 'done';
      const tgt = this.target();
      let liveAbs = tgt;
      if (s.zoom) {
        $.ticks.innerHTML = this.monthTicks(this.monthIdx(this.dateAt(tgt)) - s.drag / MONTH_PX);
      } else {
        $.ticks.innerHTML = this.dayTicks(tgt + s.animOff - s.drag / DAY_PX);
        liveAbs = Math.max(this.minAbs(), Math.round(tgt - s.drag / DAY_PX));
      }
      $.strip.style.opacity = s.fade;

      const liveStart = isA ? liveAbs : s.start;
      const liveEnd = isA ? liveStart + s.nights : liveAbs;
      const endKnown = !isA || s.endSet;

      $.root.classList.toggle('b', !isA);
      $.tabA.classList.toggle('active', isA);
      $.tabB.classList.toggle('active', isB);
      $.tabA.classList.toggle('zoom', isA && s.zoom);
      $.tabB.classList.toggle('zoom', isB && s.zoom);
      $.tabB.disabled = isA;
      $.tabA.querySelector('.zt').textContent = isA && s.zoom ? ' · МЕС' : '';
      $.tabB.querySelector('.zt').textContent = !isA && s.zoom ? 'МЕС' : '';

      const dA = $.tabA.querySelector('.date'), dB = $.tabB.querySelector('.date');
      const startText = this.fmt(this.dateAt(liveStart));
      const endText = endKnown ? this.fmt(this.dateAt(liveEnd)) : 'после заезда';
      dA.textContent = startText;
      dB.textContent = endText;
      dB.classList.toggle('empty', !endKnown);
      $.nights.textContent = !isA && s.zoom ? '' : endKnown ? nightsWord(liveEnd - liveStart) : '—';

      $.tabA.setAttribute('aria-label', 'Заезд: ' + startText + '. Нажмите, чтобы листать месяцы');
      $.tabB.setAttribute('aria-label', 'Выезд: ' + endText + '. Нажмите, чтобы листать месяцы');
      $.dial.setAttribute('aria-label', isA ? 'Дата заезда' : 'Дата выезда');
      $.dial.setAttribute('aria-valuetext', isA ? startText : endText);
      $.ok.classList.toggle('done', done);
      $.ok.setAttribute('aria-label', s.zoom ? 'Выбрать месяц' : isA ? 'Подтвердить заезд' : 'Подтвердить выезд');
      const msg = isA ? 'Заезд ' + startText : 'Выезд ' + endText;
      if (!this.drag && $.live.textContent !== msg) $.live.textContent = msg;
    }
  }

  customElements.define('compass-date-picker', CompassDatePicker);
})();
