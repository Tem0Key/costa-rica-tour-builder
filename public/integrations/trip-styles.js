/*!
 * <trip-styles> — выбор типа поездки: карточки-«аккордеон» на пружине.
 * Выбранная карточка раскрывается и показывает описание и кнопку, остальные сжимаются в полоски.
 * Текст внутри карточки имеет фиксированную ширину, поэтому при анимации не переносится заново.
 * Без зависимостей. Подключение: <script src="trip-styles.js" defer></script>
 *
 * Данные:   el.tours = [{ id, label, title, pace(0–3), text, tags:[], cta, image, credit, kind? }]
 * Свойства: el.active (индекс открытой карточки, -1 — все равны)
 * События:  'change' { index, tour }  — открыта другая карточка
 *           'choose' { index, tour }  — нажата кнопка в карточке (у kind:'custom' — переход к конструктору)
 * Атрибуты: active="1" (какая открыта при загрузке, по умолчанию 0), no-wheel, no-fonts
 */
(function () {
  if (customElements.get('trip-styles')) return;
  const FONT_URL = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap';

  const DEFAULT_TOURS = [
    {
      id: 'calm', label: '01 / ДЛЯ СЕМЕЙ', title: 'Спокойный', pace: 1,
      text: 'Больше дней отдыха и неспешные прогулки. Короткие переезды и никаких ранних подъёмов — удобно большим семьям с малышами и старшему поколению.',
      tags: ['Пляжные дни', 'Лёгкие тропы', 'Термальные источники'], cta: 'Выбрать спокойный',
      image: 'https://images.unsplash.com/photo-1710028793412-b16506b8f55d', credit: 'Stéphane Brais / Unsplash'
    },
    {
      id: 'balanced', label: '02 / САМЫЙ ПОПУЛЯРНЫЙ', title: 'Сбалансированный', pace: 2,
      text: 'Экскурсии и отдых пополам: день — вулкан и джунгли, день — океан. Золотая середина для тех, кто хочет увидеть главное и не устать.',
      tags: ['Вулкан Ареналь', 'Кофейная плантация', 'Дни на пляже'], cta: 'Выбрать сбалансированный',
      image: 'https://images.unsplash.com/photo-1536709017021-ce8f99c17e38', credit: 'Atanas Malamov / Unsplash'
    },
    {
      id: 'active', label: '03 / ДЛЯ ИСКАТЕЛЕЙ', title: 'Активный', pace: 3,
      text: 'Каждый день — новое место и новое приключение: зиплайны над кронами, рафтинг, сёрф, вулканы и ночные тропы. Адреналин включён.',
      tags: ['Зиплайны', 'Рафтинг', 'Сёрфинг'], cta: 'Выбрать активный',
      image: 'https://images.unsplash.com/photo-1717697453509-039c2dd77663', credit: 'Luis Desiro / Unsplash'
    },
    {
      id: 'custom', kind: 'custom', label: '04 / КОНСТРУКТОР', title: 'Свой маршрут', pace: 0,
      text: 'Соберите поездку сами: выберите места на планете из карточек, расставьте приоритеты и даты — маршрут подстроится под вас.',
      tags: ['Любой темп', 'Ваши места', 'Ваши даты'], cta: 'Собрать на планете',
      image: 'https://images.unsplash.com/photo-1687642188847-76cb001bbd77', credit: 'canopy gap / Unsplash'
    }
  ];

  const CSS = `
:host{display:block;position:relative;
  --ts-accent:#F2B544; --ts-accent-ink:#17120A; --ts-radius:18px; --ts-gap:8px;
  --ts-font:Inter,system-ui,sans-serif; --ts-mono:'JetBrains Mono',ui-monospace,monospace}
*{box-sizing:border-box}
.row{position:relative;display:flex;gap:var(--ts-gap);user-select:none;-webkit-user-select:none;touch-action:pan-y;font-family:var(--ts-font)}
.row.v{flex-direction:column}
.card{position:relative;flex:none;overflow:hidden;border-radius:var(--ts-radius);background:#141A22;cursor:pointer;outline:none;
  -webkit-tap-highlight-color:transparent;isolation:isolate}
.card:focus-visible{box-shadow:0 0 0 2px var(--ts-accent)}
.bg{position:absolute;top:0;left:50%;height:100%;max-width:none;object-fit:cover;transform:translateX(-50%) scale(var(--z,1));
  transition:transform .9s cubic-bezier(.2,.8,.2,1);pointer-events:none;display:block}
.v .bg{top:50%;left:0;width:100%;transform:translateY(-50%) scale(var(--z,1))}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,10,12,.5) 0%,rgba(8,10,12,.05) 28%,rgba(8,10,12,.12) 52%,rgba(8,10,12,.78) 100%);pointer-events:none}
.top{position:absolute;left:14px;right:12px;top:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;z-index:2}
.lbl{font-family:var(--ts-mono);font-size:10px;font-weight:700;letter-spacing:.14em;color:rgba(255,255,255,.86);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.btn{flex:none;width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,.45);background:rgba(10,12,16,.28);
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;
  transition:transform .45s cubic-bezier(.3,1.4,.5,1),background .2s}
.btn:hover{background:rgba(255,255,255,.18)}
.btn svg{transition:transform .45s cubic-bezier(.3,1.4,.5,1)}
.card.on .btn svg{transform:rotate(45deg)}
.short{position:absolute;left:16px;bottom:16px;font-size:20px;font-weight:600;letter-spacing:-.02em;color:#fff;white-space:nowrap;z-index:2;pointer-events:none;
  text-shadow:0 2px 14px rgba(0,0,0,.35)}
.full{position:absolute;left:22px;bottom:22px;z-index:2;display:flex;flex-direction:column;gap:12px;color:#fff}
.full h3{margin:0;font-size:36px;line-height:1;font-weight:700;letter-spacing:-.03em;text-shadow:0 2px 20px rgba(0,0,0,.3)}
.full p{margin:0;font-size:14px;line-height:1.5;color:rgba(255,255,255,.88);text-shadow:0 1px 10px rgba(0,0,0,.35)}
.pace{display:flex;align-items:center;gap:10px;font-family:var(--ts-mono);font-size:10px;letter-spacing:.16em;color:rgba(255,255,255,.8)}
.bars{display:flex;gap:4px}
.bars i{width:22px;height:4px;border-radius:2px;background:rgba(255,255,255,.28)}
.bars i.f{background:var(--ts-accent)}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.tags span{font-size:12px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.18);
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);white-space:nowrap}
.cta{align-self:flex-start;display:inline-flex;align-items:center;gap:10px;margin-top:2px;height:44px;padding:0 18px 0 20px;border:none;border-radius:999px;
  background:var(--ts-accent);color:var(--ts-accent-ink);font:600 14px var(--ts-font);cursor:pointer;transition:transform .2s,filter .2s;white-space:nowrap}
.cta:hover{transform:translateX(2px);filter:brightness(1.06)}
.cta:focus-visible{outline:2px solid #fff;outline-offset:2px}
.credit{position:absolute;right:14px;bottom:10px;font-family:var(--ts-mono);font-size:9px;letter-spacing:.08em;color:rgba(255,255,255,.5);z-index:2;white-space:nowrap}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media (prefers-reduced-motion:reduce){.bg,.btn,.btn svg{transition:none}}
`;
  const PLUS = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sized = (u, w) => /images\.unsplash\.com/.test(u || '') ? `${u.split('?')[0]}?w=${w}&q=80&auto=format&fit=crop` : u;

  class TripStyles extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      const st = el('style'); st.textContent = CSS; this.shadowRoot.append(st);
      this.$row = el('div', 'row'); this.$row.setAttribute('role', 'tablist'); this.$row.setAttribute('aria-label', 'Тип поездки');
      this.$live = el('div', 'sr'); this.$live.setAttribute('aria-live', 'polite');
      this.shadowRoot.append(this.$row, this.$live);
      this._tours = DEFAULT_TOURS;
      this._active = 0;
      this.cards = [];
      this.W = 0;
      this.bind();
    }

    /* ---------- API ---------- */
    get tours() { return this._tours.slice(); }
    set tours(v) { this._tours = Array.isArray(v) && v.length ? v : DEFAULT_TOURS; this._active = Math.min(this._active, this._tours.length - 1); this.build(); }
    get active() { return this._active; }
    set active(i) { this.setActive(+i, false); }

    connectedCallback() {
      if (!this.hasAttribute('no-fonts') && !document.querySelector('link[data-ts-fonts]')) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONT_URL; l.dataset.tsFonts = ''; document.head.appendChild(l);
      }
      if (this.hasAttribute('active')) this._active = Math.max(-1, Math.min(this._tours.length - 1, parseInt(this.getAttribute('active'), 10) || 0));
      if (!this.cards.length) this.build();
      this.ro = new ResizeObserver(() => this.layout());
      this.ro.observe(this);
      this.alive = true;
      this.raf = requestAnimationFrame((t) => this.tick(t));
    }
    disconnectedCallback() { this.alive = false; cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); }

    /* ---------- построение ---------- */
    build() {
      this.$row.textContent = '';
      this.cards = this._tours.map((t, i) => {
        const card = el('div', 'card'); card.tabIndex = i === Math.max(0, this._active) ? 0 : -1;
        card.setAttribute('role', 'tab');
        const img = el('img', 'bg'); img.alt = ''; img.decoding = 'async'; img.draggable = false; img.src = sized(t.image, 1400);
        const shade = el('div', 'shade');
        const top = el('div', 'top'); const lbl = el('span', 'lbl', t.label || '');
        const btn = el('button', 'btn'); btn.type = 'button'; btn.innerHTML = PLUS; btn.tabIndex = -1;
        top.append(lbl, btn);
        const short = el('div', 'short', (t.title || '') + '.');
        const full = el('div', 'full');
        full.append(el('h3', null, (t.title || '') + '.'), el('p', null, t.text || ''));
        const pace = el('div', 'pace');
        if (t.pace > 0) { const bars = el('span', 'bars'); for (let k = 1; k <= 3; k++) bars.append(el('i', k <= t.pace ? 'f' : '')); pace.append('ТЕМП', bars); }
        else pace.append('ТЕМП — ВАШ');
        full.append(pace);
        if (t.tags && t.tags.length) { const tg = el('div', 'tags'); t.tags.forEach((x) => tg.append(el('span', null, x))); full.append(tg); }
        const cta = el('button', 'cta'); cta.type = 'button'; cta.append(t.cta || 'Выбрать'); cta.insertAdjacentHTML('beforeend', ARROW);
        full.append(cta);
        const credit = t.credit ? el('div', 'credit', t.credit) : null;
        card.append(img, shade, top, short, full); if (credit) card.append(credit);
        this.$row.append(card);
        btn.addEventListener('click', (e) => { e.stopPropagation(); this.setActive(i === this._active ? -1 : i, true); });
        cta.addEventListener('click', (e) => { e.stopPropagation(); this.emit('choose', i); });
        card.addEventListener('click', () => { if (this.dragMoved) return; if (i !== this._active) this.setActive(i, true); });
        card.addEventListener('keydown', (e) => {
          if (e.target !== card) return;
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.setActive(i === this._active ? -1 : i, true); }
        });
        return { el: card, img, short, full, btn, cta, credit, size: 0, vel: 0, o: 0 };
      });
      this.applyState();
      this.layout(true);
    }

    /* ---------- геометрия ---------- */
    layout(snap) {
      const w = this.getBoundingClientRect().width || 900;
      const n = this.cards.length; if (!n) return;
      this.W = w;
      this.vert = w < 560;
      this.$row.classList.toggle('v', this.vert);
      const gap = 8;
      if (this.vert) {
        this.cMin = 76; this.cMax = Math.round(Math.min(470, Math.max(400, w * 1.15)));
        this.total = this.cMax + (n - 1) * this.cMin;          // общая высота
        this.contentW = w - 44;
        this.cards.forEach((c) => { c.el.style.width = '100%'; c.img.style.width = '100%'; c.img.style.height = this.cMax + 'px'; c.img.style.left = '0'; });
        this.$row.style.height = this.total + (n - 1) * gap + 'px';
      } else {
        this.cMin = Math.round(Math.max(72, Math.min(132, w * 0.12)));
        const H = Math.round(Math.max(340, Math.min(460, w * 0.46)));
        this.total = w - (n - 1) * gap;
        this.cMax = this.total - (n - 1) * this.cMin;
        this.contentW = Math.max(220, Math.min(520, this.cMax - 44));
        this.$row.style.height = H + 'px';
        this.cards.forEach((c) => { c.el.style.height = H + 'px'; c.img.style.width = Math.max(this.cMax, H * 1.2) + 'px'; c.img.style.height = '100%'; c.img.style.left = ''; });
      }
      this.cards.forEach((c) => { c.full.style.width = this.contentW + 'px'; });
      if (snap) this.cards.forEach((c, i) => { c.size = this.target(i); c.vel = 0; });
      this.render();
    }
    target(i) {
      const n = this.cards.length;
      if (this._active < 0) return this.total / n;
      return i === this._active ? this.cMax : this.cMin;
    }

    /* ---------- пружина ---------- */
    tick(now) {
      if (!this.alive) return;
      const dt = Math.min(1 / 30, (now - (this.lt || now)) / 1000); this.lt = now;
      let moving = false;
      const k = 210, d = 2 * Math.sqrt(k) * 0.68;               // жёсткость и затухание: небольшой «перелёт»
      this.cards.forEach((c, i) => {
        const t = this.target(i);
        const a = k * (t - c.size) - d * c.vel;
        c.vel += a * dt; c.size += c.vel * dt;
        if (Math.abs(t - c.size) < 0.3 && Math.abs(c.vel) < 0.5) { c.size = t; c.vel = 0; } else moving = true;
      });
      if (moving || this.dirty) { this.dirty = false; this.render(); }
      this.raf = requestAnimationFrame((t) => this.tick(t));
    }
    render() {
      // нормируем, чтобы сумма всегда равнялась ширине (высоте) ряда — пружина не «выдавливает» карточки за край
      const sum = this.cards.reduce((s, c) => s + Math.max(1, c.size), 0) || 1;
      const kf = this.total / sum;
      this.cards.forEach((c, i) => {
        const px = Math.max(this.vert ? 40 : 30, c.size * kf);
        c.el.style[this.vert ? 'height' : 'width'] = px.toFixed(2) + 'px';
        const open = Math.max(0, Math.min(1, (c.size - this.cMin) / Math.max(1, this.cMax - this.cMin)));
        const fo = this._active < 0 ? 0 : Math.max(0, (open - 0.55) / 0.45);  // описание появляется ближе к концу раскрытия
        c.full.style.opacity = fo.toFixed(3);
        c.full.style.transform = `translateY(${((1 - fo) * 14).toFixed(1)}px)`;
        c.full.style.visibility = fo < 0.01 ? 'hidden' : 'visible';
        c.short.style.opacity = this._active < 0 && open < 0.6 ? '1' : Math.max(0, 1 - open * 2.2).toFixed(3);
        if (c.credit) c.credit.style.opacity = (fo * 0.9).toFixed(3);
        c.el.style.setProperty('--z', (1.06 - 0.06 * open).toFixed(4));
      });
    }

    /* ---------- выбор ---------- */
    setActive(i, user) {
      const n = this.cards.length;
      i = Math.max(-1, Math.min(n - 1, i));
      if (i === this._active) return;
      this._active = i;
      this.applyState();
      if (i >= 0) this.$live.textContent = this._tours[i].title || '';
      if (user) this.emit('change', i);
    }
    applyState() {
      const i = this._active;
      this.cards.forEach((c, j) => {
        const on = j === i;
        c.el.classList.toggle('on', on);
        c.el.setAttribute('aria-selected', String(on));
        c.el.setAttribute('aria-expanded', String(on));
        c.el.tabIndex = j === Math.max(0, i) ? 0 : -1;
        c.btn.setAttribute('aria-label', on ? 'Свернуть' : 'Открыть: ' + (this._tours[j].title || ''));
        c.cta.tabIndex = on ? 0 : -1;
      });
      this.dirty = true;
    }
    emit(type, i) {
      this.dispatchEvent(new CustomEvent(type, { detail: { index: i, tour: i >= 0 ? this._tours[i] : null }, bubbles: true, composed: true }));
    }
    step(dir) {
      const n = this.cards.length, cur = this._active < 0 ? (dir > 0 ? -1 : n) : this._active;
      const j = cur + dir;
      if (j < 0 || j >= n) return false;
      this.setActive(j, true);
      return true;
    }

    /* ---------- ввод: колесо, перетаскивание, клавиатура ---------- */
    bind() {
      const row = this.$row;
      this.acc = 0; this.wheelT = 0;
      row.addEventListener('wheel', (e) => {
        if (this.hasAttribute('no-wheel')) return;
        const v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (!v) return;
        const dir = v > 0 ? 1 : -1, n = this.cards.length, cur = this._active;
        // на краях отдаём прокрутку странице
        if ((dir > 0 && cur >= n - 1) || (dir < 0 && cur <= 0 && cur !== -1)) { this.acc = 0; return; }
        e.preventDefault();
        const now = performance.now();
        if (now - this.wheelT < 420) return;               // одна карточка за жест
        this.acc += e.deltaMode === 1 ? v * 20 : v;
        if (Math.abs(this.acc) >= 40) { this.acc = 0; this.wheelT = now; this.step(dir); }
      }, { passive: false });

      let d = null;
      row.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        d = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        this.dragMoved = false;
      });
      row.addEventListener('pointermove', (e) => {
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          d.moved = true; this.dragMoved = true;
          try { row.setPointerCapture(e.pointerId); } catch (_) {}
        }
        if (d.moved && !d.stepped && Math.abs(dx) > 48) { d.stepped = true; this.step(dx < 0 ? 1 : -1); }   // один шаг за жест
      });
      const end = (e) => {
        if (!d || d.id !== e.pointerId) return;
        const moved = d.moved; d = null;
        try { row.releasePointerCapture(e.pointerId); } catch (_) {}
        if (moved) setTimeout(() => { this.dragMoved = false; }, 0);
      };
      row.addEventListener('pointerup', end);
      row.addEventListener('pointercancel', end);
      row.addEventListener('keydown', (e) => {
        const map = this.vert ? { ArrowDown: 1, ArrowUp: -1 } : { ArrowRight: 1, ArrowLeft: -1 };
        if (!(e.key in map)) return;
        e.preventDefault();
        if (this.step(map[e.key])) this.cards[this._active].el.focus();
      });
    }
  }

  customElements.define('trip-styles', TripStyles);
})();
