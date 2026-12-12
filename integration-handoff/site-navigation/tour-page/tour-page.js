/*!
 * <tour-page> — страница готового тура: «шахматка» из фото и текста, которая листается скроллом.
 * Страница не прокручивается: блоки разъезжаются в стороны, а следующий поднимается снизу.
 * Последний шаг — кнопка «Подтвердить выбор».
 *
 * Данные:   el.tour = { id, label, accent, hero:{...}, sections:[{...}], cta:{...} }  (по умолчанию — «Сбалансированный»)
 * Атрибуты: no-fonts — не подключать Google Fonts;  start="0" — с какого шага начать
 * События:  stepchange {index, total}, confirm {id, tour}, back {id} (ссылка «Выбрать другой тур»)
 * Методы:   next(), prev(), go(i)
 * Свойства: index (только чтение), total
 */
(() => {
  if (customElements.get('tour-page')) return;

  const FONT_URL = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500&display=swap';

  const BALANCED = {
    id: 'balanced',
    label: 'Сбалансированный тур',
    accent: '#2F7A64',
    hero: {
      type: 'Сбалансированный',
      image: 'https://images.unsplash.com/photo-1668544732944-ac3f384f8e5f',
      caption: 'Река Рио-Селесте, национальный парк «Вулкан Тенорио»',
      credit: 'Victor Larracuente / Unsplash',
      kicker: 'Ритм 50 / 50',
      title: 'Открытия и отдых — поровну',
      text: [
        'Самый популярный ритм поездки по Коста-Рике. День-два впечатлений — джунгли, вулкан, животные, — а потом день, когда ничего не нужно планировать.',
        'Утро в лесу, вечер у океана. Без гонки по достопримечательностям и без скуки на шезлонге.'
      ],
      facts: [{ v: '10 дней', k: 'в поездке' }, { v: '3 региона', k: 'без долгих переездов' }, { v: 'Средняя', k: 'активность' }]
    },
    sections: [
      {
        kicker: 'Отдых',
        title: 'Дни у океана',
        text: 'Тихоокеанское побережье: тёплая вода, длинные пляжи и закаты, на которые выходит весь посёлок. Между выездами — свободные дни: гамак, кокос, урок сёрфинга, если захочется.',
        facts: [{ v: 'Свободные', k: 'дни между выездами' }, { v: 'Сёрф', k: 'по желанию' }],
        image: 'https://images.unsplash.com/photo-1685816743223-25081c377e82',
        caption: 'Санта-Тереса, полуостров Никоя',
        credit: 'Maria Belen Toso / Unsplash'
      },
      {
        kicker: 'Национальный парк',
        title: 'Тропы Мануэль-Антонио',
        text: 'Утренняя прогулка с гидом по джунглям, которые выходят прямо к белому песку. Ленивцы в кронах, обезьяны-капуцины, игуаны — гид с подзорной трубой покажет то, мимо чего вы бы прошли.',
        facts: [{ v: 'Утро', k: 'лучшее время для животных' }, { v: 'С гидом', k: 'лёгкие тропы' }],
        image: 'https://images.unsplash.com/photo-1536709017021-ce8f99c17e38',
        caption: 'Мануэль-Антонио, Пунтаренас',
        credit: 'Atanas Malamov / Unsplash'
      },
      {
        kicker: 'Вулкан',
        title: 'Ареналь и горячие источники',
        text: 'Ла-Фортуна у подножия вулкана: днём — подвесные мосты над кронами дождевого леса, вечером — термальные источники, которые греет сама земля. Самый приятный способ устать.',
        facts: [{ v: 'Мосты', k: 'над кронами' }, { v: 'Термы', k: 'вечером' }],
        image: 'https://images.unsplash.com/photo-1611223156134-07ade11dfe6a',
        caption: 'Вулкан Ареналь, Алахуэла',
        credit: 'Fabio Fistarol / Unsplash'
      }
    ],
    cta: {
      kicker: 'Сбалансированный тур · 10 дней',
      title: 'Отправляемся?',
      button: 'Подтвердить выбор',
      back: 'Выбрать другой тур',
      image: 'https://images.unsplash.com/photo-1580495024618-3fb7d34affbd',
      credit: 'James Ting / Unsplash · Монтеверде'
    }
  };

  const CSS = `
:host{display:block;position:relative;height:100vh;height:100svh;min-height:520px;overflow:hidden;touch-action:none;
  --tp-paper:#F2EFE8; --tp-ink:#17150F; --tp-muted:#6F685B; --tp-line:rgba(23,21,15,.14); --tp-accent:#2F7A64;
  --tp-serif:'Cormorant Garamond',Georgia,serif; --tp-sans:Inter,system-ui,sans-serif; --tp-mono:'JetBrains Mono',ui-monospace,monospace}
*{box-sizing:border-box}
.root{position:absolute;inset:0;background:var(--tp-paper);color:var(--tp-ink);font-family:var(--tp-sans);outline:none;user-select:none;-webkit-user-select:none}
button:focus-visible{outline:2px solid var(--tp-accent);outline-offset:3px;border-radius:6px}
.sec{position:absolute;inset:0;visibility:hidden;pointer-events:none}
.ph{position:absolute;overflow:hidden;border-radius:18px;background:#d9d2c2;will-change:transform;box-shadow:0 30px 60px -30px rgba(23,21,15,.45)}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;will-change:transform}
.ph .sh{position:absolute;inset:0;background:linear-gradient(180deg,transparent 52%,rgba(8,10,8,.62) 100%)}
.cap{position:absolute;left:clamp(20px,3vw,40px);right:clamp(20px,3vw,40px);bottom:clamp(18px,3vh,34px);color:#fff;display:flex;flex-direction:column;gap:6px}
.cap .ty{font:500 10px var(--tp-mono);letter-spacing:.3em;opacity:.8}
.cap h1{margin:0;font-family:var(--tp-serif);font-weight:600;font-size:clamp(44px,6.4vw,104px);line-height:.92;letter-spacing:-.01em;text-shadow:0 4px 30px rgba(0,0,0,.3)}
.cap .pl{display:flex;justify-content:space-between;align-items:flex-end;gap:16px}
.cap i{font-family:var(--tp-serif);font-style:italic;font-weight:500;font-size:clamp(16px,1.6vw,22px);opacity:.95}
.cap em{font:500 9px var(--tp-mono);font-style:normal;letter-spacing:.1em;opacity:.55;white-space:nowrap}
.tx{position:absolute;display:flex;flex-direction:column;justify-content:center;gap:16px}
.tx > *{will-change:transform,opacity}
.k{font:500 10.5px var(--tp-mono);letter-spacing:.24em;color:var(--tp-accent);text-transform:uppercase}
.tx h2{margin:0;font-family:var(--tp-serif);font-weight:600;font-size:clamp(30px,2.8vw,42px);line-height:1.02}
.tx p{margin:0;font-size:15px;line-height:1.7;color:#3D382F}
.fx{display:flex;gap:22px;padding-top:14px;border-top:1px solid var(--tp-line);flex-wrap:wrap}
.fx div{min-width:0}
.fx b{display:block;font-family:var(--tp-serif);font-weight:600;font-size:22px;line-height:1.05;color:var(--tp-ink)}
.fx span{display:block;margin-top:4px;font-size:11.5px;line-height:1.35;color:var(--tp-muted)}
.hint{position:absolute;display:flex;align-items:center;gap:10px;font:500 10px var(--tp-mono);letter-spacing:.24em;color:var(--tp-muted);z-index:5;pointer-events:none}
.hint svg{animation:tpBob 1.8s ease-in-out infinite}
@keyframes tpBob{0%,100%{transform:translateY(0)}50%{transform:translateY(5px)}}
.cta{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:0 24px;visibility:hidden;color:#fff}
.cta > *{will-change:transform,opacity;position:relative}
.cta .bg{position:absolute;inset:0;overflow:hidden;background:#1d2a22}
.cta .bg img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;will-change:transform}
.cta .bg::after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,rgba(8,12,9,.35) 0%,rgba(8,12,9,.62) 75%)}
.cta .bg em{position:absolute;right:18px;bottom:14px;z-index:1;font:500 9px var(--tp-mono);font-style:normal;letter-spacing:.1em;color:rgba(255,255,255,.5)}
.cta .k{color:rgba(255,255,255,.85)}
.cta h2{margin:0;font-family:var(--tp-serif);font-weight:600;font-size:clamp(52px,7vw,96px);line-height:.95;text-shadow:0 6px 40px rgba(0,0,0,.35)}
.go{margin-top:12px;border:none;border-radius:999px;padding:18px 34px;background:var(--tp-paper);color:var(--tp-ink);font:500 15px var(--tp-sans);letter-spacing:.02em;cursor:pointer;
  display:inline-flex;align-items:center;gap:12px;box-shadow:0 18px 40px -16px rgba(23,21,15,.55);transition:background .25s,transform .25s}
.go:hover{background:#fff;color:var(--tp-accent);transform:translateY(-2px)}
.go svg{transition:transform .25s}
.go:hover svg{transform:translateX(3px)}
.alt{border:none;background:none;font:500 12px var(--tp-sans);letter-spacing:.08em;color:rgba(255,255,255,.75);cursor:pointer;padding:8px;text-decoration:underline;text-underline-offset:4px;text-decoration-color:rgba(255,255,255,.35)}
.alt:hover{color:#fff}
.ring{position:absolute!important;width:min(70vmin,620px);aspect-ratio:1;border-radius:50%;border:1px solid rgba(255,255,255,.22);pointer-events:none}
.ring.b{width:min(92vmin,820px)}
.narrow .narrow .narrow .narrow .tx{gap:10px}
.narrow .tx h2{font-size:28px}
.narrow .tx p{font-size:14px;line-height:1.6}
.narrow .fx{gap:16px;padding-top:10px}
.narrow .fx b{font-size:18px}
.narrow .cap h1{font-size:clamp(28px,9.4vw,40px)}
.narrow .narrow .narrow .cap em{display:none}
@media (prefers-reduced-motion:reduce){.hint svg{animation:none}}
`;

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sized = (u, w) => /images\.unsplash\.com/.test(u || '') ? `${u.split('?')[0]}?w=${w}&q=80&auto=format&fit=crop` : u;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const eo = (t) => 1 - Math.pow(1 - t, 3);                     // easeOutCubic
  const eio = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);  // easeInOutCubic
  const pad = (n) => String(n).padStart(2, '0');
  const ARROW_DOWN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v16M5 13l7 7 7-7"/></svg>';
  const ARROW_RIGHT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>';

  class TourPage extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      const st = el('style'); st.textContent = CSS; this.shadowRoot.append(st);
      this._tour = BALANCED;
      this.p = 0; this.goal = 0; this.base = 0; this.intro = 0;
    }
    get tour() { return this._tour; }
    set tour(v) { if (v && v.hero) { this._tour = v; if (this.isConnected) this.build(); } }
    get index() { return this.base; }
    get total() { return this.N + 1; }

    connectedCallback() {
      if (!this.hasAttribute('no-fonts') && !document.querySelector('link[data-tp-fonts]')) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONT_URL; l.dataset.tpFonts = ''; document.head.appendChild(l);
      }
      this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.build();
      const s = parseInt(this.getAttribute('start'), 10);
      if (s > 0) { this.p = this.goal = this.base = clamp(s, 0, this.N); this.intro = 1; }
      this.ro = new ResizeObserver(() => { this.layout(); this.render(); });
      this.ro.observe(this);
      this.bindInput();
      this.introStart = performance.now();
      this.loop();
    }
    disconnectedCallback() {
      this.ro && this.ro.disconnect();
      cancelAnimationFrame(this.raf);
      removeEventListener('keydown', this.onKey);
    }

    /* ---------- разметка ---------- */
    build() {
      const R = this.shadowRoot, T = this._tour;
      R.querySelector('.root')?.remove();
      this.style.setProperty('--tp-accent', T.accent || '#2F7A64');
      const root = el('div', 'root'); root.tabIndex = 0; root.setAttribute('role', 'region'); root.setAttribute('aria-label', T.label || '');
      this.$root = root;


      // блоки: hero + разделы
      const blocks = [{ ...T.hero, hero: true }, ...(T.sections || [])];
      this.N = blocks.length;                // шаги 0..N-1 — блоки, N — финальная кнопка
      this.secs = blocks.map((b, i) => {
        const sec = el('section', 'sec'); sec.setAttribute('aria-hidden', 'true');
        const ph = el('div', 'ph');
        const img = el('img'); img.alt = b.caption || ''; img.decoding = 'async'; img.draggable = false; img.src = sized(b.image, 1600);
        const cap = el('div', 'cap');
        if (b.hero) { cap.append(el('div', 'ty', 'ТИП ТУРА'), el('h1', null, b.type || '')); }
        const pl = el('div', 'pl'); pl.append(el('i', null, b.caption || '')); if (b.credit) pl.append(el('em', null, b.credit));
        cap.append(pl);
        ph.append(img, el('div', 'sh'), cap);
        const tx = el('div', 'tx');
        const lines = [];
        const kk = el('div', 'k', b.hero ? b.kicker : `${pad(i)} · ${b.kicker || ''}`); lines.push(kk);
        lines.push(el('h2', null, b.title || ''));
        [].concat(b.text || []).forEach((t) => lines.push(el('p', null, t)));
        if (b.facts && b.facts.length) {
          const fx = el('div', 'fx');
          b.facts.forEach((f) => { const d = el('div'); d.append(el('b', null, f.v), el('span', null, f.k)); fx.append(d); });
          lines.push(fx);
        }
        tx.append(...lines);
        sec.append(ph, tx);
        root.append(sec);
        return { sec, ph, img, tx, lines, side: i % 2 ? 1 : -1 };   // -1 — фото слева, 1 — справа
      });

      // финал
      const C = T.cta || {};
      const cta = el('div', 'cta');
      const bg = el('div', 'bg'), bgi = el('img'); bgi.alt = ''; bgi.decoding = 'async'; bgi.draggable = false;
      if (C.image) bgi.src = sized(C.image, 2000);
      bg.append(bgi); if (C.credit) bg.append(el('em', null, C.credit));
      const r1 = el('div', 'ring'), r2 = el('div', 'ring b');
      const ck = el('div', 'k', C.kicker || T.label || '');
      const ch = el('h2', null, C.title || 'Отправляемся?');
      const go = el('button', 'go'); go.type = 'button'; go.append(C.button || 'Подтвердить выбор'); go.insertAdjacentHTML('beforeend', ARROW_RIGHT);
      go.addEventListener('click', () => this.emit('confirm', { id: T.id, tour: T }));
      const alt = el('button', 'alt', C.back || 'Выбрать другой тур'); alt.type = 'button';
      alt.addEventListener('click', () => this.emit('back', { id: T.id }));
      cta.append(bg, r1, r2, ck, ch, go, alt);
      this.cta = { el: cta, bg, bgi, rings: [r1, r2], lines: [ck, ch, go, alt], go, alt };
      root.append(cta);

      // подсказка
      const hint = el('div', 'hint'); hint.innerHTML = ARROW_DOWN; hint.append('ЛИСТАЙТЕ ВНИЗ');
      this.$hint = hint;

      root.append(hint);
      R.append(root);

      this.base = this.goal = clamp(Math.round(this.base), 0, this.N);
      this.p = this.base;
      this.layout();
      this.render();
    }

    layout() {
      const W = this.clientWidth || innerWidth, H = this.clientHeight || innerHeight;
      this.W = W; this.H = H;
      const narrow = W < 760;
      this.narrow = narrow;
      this.$root.classList.toggle('narrow', narrow);
      const m = narrow ? 12 : 16, topH = m;
      this.secs.forEach((s) => {
        let pr, tr;
        if (narrow) {
          const ph = Math.round((H - topH) * 0.5);
          pr = { left: m, top: topH, width: W - 2 * m, height: ph };
          tr = { left: 24, top: topH + ph + 22, width: W - 48, height: H - (topH + ph + 22) - 28 };
        } else {
          const pw = Math.round(Math.min(W * 0.75, W - 380) - m);
          const tw = W - pw - m - 2 * 56;
          pr = { left: s.side < 0 ? m : W - m - pw, top: topH, width: pw, height: H - topH - m };
          tr = { left: s.side < 0 ? m + pw + 56 : 56, top: topH, width: tw, height: H - topH - m };
        }
        Object.assign(s.ph.style, { left: pr.left + 'px', top: pr.top + 'px', width: pr.width + 'px', height: pr.height + 'px' });
        Object.assign(s.tx.style, { left: tr.left + 'px', top: tr.top + 'px', width: tr.width + 'px', height: tr.height + 'px', justifyContent: narrow ? 'flex-start' : 'center' });
        s.pr = pr; s.tr = tr;
      });
      // подсказка — под текстом первого блока
      const t0 = this.secs[0].tr;
      Object.assign(this.$hint.style, narrow
        ? { left: '50%', bottom: '14px', top: '', transform: 'translateX(-50%)' }
        : { left: t0.left + 'px', bottom: '34px', top: '', transform: '' });
    }

    /* ---------- отрисовка по прогрессу p ---------- */
    render() {
      const p = this.p, H = this.H, W = this.W;
      const introE = this.intro;
      this.secs.forEach((s, i) => {
        const u = p - i;
        const vis = u > -1 && u < 1 && (i > 0 || introE > 0);
        s.sec.style.visibility = vis ? 'visible' : 'hidden';
        s.sec.setAttribute('aria-hidden', String(!(Math.abs(u) < 0.5)));
        if (!vis) return;
        const a = u < 0 ? 1 + u : 1;           // въезд снизу
        const b = u > 0 ? u : 0;               // уход в стороны
        let phT = '', imgT = '', phO = 1;
        if (i === 0 && introE < 1 && u >= 0) {
          // самое первое появление: фото выезжает слева, текст — справа
          const e = eio(clamp(introE / 0.85));
          phT = `translateX(${s.side * (1 - e) * (s.pr.width + s.pr.left + 40)}px)`;
          imgT = `scale(${1.08 - 0.08 * e})`;
        } else if (a < 1) {
          const e = eo(clamp((a - 0.18) / 0.82));
          phT = `translateY(${(1 - e) * (H - s.pr.top + 30)}px)`;
          imgT = `scale(${1.14 - 0.14 * e}) translateY(${(1 - e) * -8}%)`;
        }
        if (b > 0) {
          const e = eio(clamp(b / 0.72));
          const dx = this.narrow ? W : s.pr.width + 60;
          phT = `translateX(${s.side * e * dx}px) scale(${1 - 0.04 * e})`;
          phO = 1 - 0.35 * e;
        }
        s.ph.style.transform = phT; s.ph.style.opacity = phO; s.img.style.transform = imgT;

        const n = s.lines.length;
        s.lines.forEach((ln, k) => {
          let t = '', o = 1;
          if (i === 0 && introE < 1 && u >= 0) {
            const e = eo(clamp((introE - 0.25 - k * 0.08) / 0.55));
            t = `translateX(${-s.side * (1 - e) * 70}px)`; o = e;
          } else if (a < 1) {
            const e = eo(clamp((a - 0.3 - k * 0.09) / 0.5));
            t = `translateY(${(1 - e) * 80}px)`; o = e;
          }
          if (b > 0) {
            const e = eio(clamp((b - (n - 1 - k) * 0.035) / 0.65));
            const dx = this.narrow ? W : s.tr.width + 120;
            t = `translateX(${-s.side * e * dx}px)`; o = 1 - e;
          }
          ln.style.transform = t; ln.style.opacity = o.toFixed(3);
        });
      });

      // финальная кнопка
      const c = this.cta, a = clamp(p - (this.N - 1));
      c.el.style.visibility = a > 0 ? 'visible' : 'hidden';
      { const e = eo(clamp(a / 0.9)); c.bg.style.opacity = e.toFixed(3); c.bgi.style.transform = `scale(${1.12 - 0.12 * e})`; }
      c.el.style.pointerEvents = a > 0.9 ? 'auto' : 'none';
      c.lines.forEach((ln, k) => {
        const e = eo(clamp((a - 0.3 - k * 0.08) / 0.5));
        ln.style.transform = `translateY(${(1 - e) * 70}px)`; ln.style.opacity = e.toFixed(3);
      });
      c.rings.forEach((r, k) => {
        const e = eo(clamp((a - 0.2 - k * 0.1) / 0.7));
        r.style.transform = `scale(${0.6 + 0.4 * e})`; r.style.opacity = (e * (k ? 0.6 : 1)).toFixed(3);
      });

      // счётчик, точки, подсказка
      this.$hint.style.opacity = (clamp(1 - p * 5) * clamp((introE - 0.7) / 0.3)).toFixed(3);
    }

    /* ---------- анимационный цикл ---------- */
    loop() {
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min(64, now - last); last = now;
        let dirty = false;
        if (this.intro < 1) {
          this.intro = this.reduce ? 1 : clamp((now - this.introStart) / 3200);
          dirty = true;
        }
        const d = this.goal - this.p;
        if (Math.abs(d) > 0.0005) {
          // во время жеста прогресс мягко догоняет колесо/палец, при доводке — ещё мягче
          const tau = this.reduce ? 20 : (this.snapping ? 340 : this.touching ? 70 : 200);
          this.p += d * (1 - Math.exp(-dt / tau));
          if (this.snapping && Math.abs(this.goal - this.p) < 0.002) { this.p = this.goal; this.snapping = false; this.commit(this.goal); }
          dirty = true;
        } else if (this.snapping) { this.p = this.goal; this.snapping = false; this.commit(this.goal); dirty = true; }
        if (dirty || this.dirty) { this.dirty = false; this.render(); }
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }
    commit(i) {
      if (i !== this.base) {
        this.base = i;
        this.emit('stepchange', { index: i, total: this.N + 1 });
        if (i === this.N) this.cta.go.focus({ preventScroll: true, focusVisible: false });
      }
    }

    /* ---------- управление ---------- */
    go(i) {
      i = clamp(Math.round(i), 0, this.N);
      this.goal = i; this.snapping = true; this.intro = Math.max(this.intro, 0.999);
    }
    next() { this.go(this.base + 1); }
    prev() { this.go(this.base - 1); }

    // сдвиг прогресса жестом: не дальше одного шага от текущего
    push(d) {
      if (this.intro < 0.45) return;
      if (this.snapping) {                     // новый жест во время доводки — шаг уже засчитан
        this.snapping = false;
        if (Math.round(this.goal) !== this.base && Math.abs(this.goal - this.p) < 0.5) this.commit(this.goal);
      }
      this.goal = clamp(this.goal + d, Math.max(0, this.base - 1), Math.min(this.N, this.base + 1));
      clearTimeout(this.idleT);
      this.idleT = setTimeout(() => this.settle(0), 180);
    }
    settle(vel) {
      const off = this.goal - this.base;
      let t = this.base;
      if (off > 0.18 || (vel > 0.35 && off > 0.04)) t = this.base + 1;
      else if (off < -0.18 || (vel < -0.35 && off < -0.04)) t = this.base - 1;
      this.goal = clamp(t, 0, this.N); this.snapping = true;
    }
    // компонент «перехватывает» прокрутку, только когда целиком занимает экран
    engaged() {
      const r = this.getBoundingClientRect();
      return Math.abs(r.top) < 4 && r.bottom >= innerHeight - 4;
    }

    bindInput() {
      this.addEventListener('wheel', (e) => {
        if (!this.engaged()) return;
        const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * this.H : e.deltaY;
        if (Math.abs(dy) < Math.abs(e.deltaX)) return;
        const atStart = this.base === 0 && this.goal <= 0.001 && this.p <= 0.01 && dy < 0;
        const atEnd = this.base === this.N && this.goal >= this.N - 0.001 && this.p >= this.N - 0.01 && dy > 0;
        if (atStart || atEnd) return;                 // отдаём прокрутку странице
        e.preventDefault();
        this.push(Math.sign(dy) * Math.min(Math.abs(dy), 120) / (this.H * 0.55));
      }, { passive: false });

      // касания: тянем вверх — следующий блок поднимается
      let ty = null, tlast = 0, tvel = 0, tt = 0;
      this.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        ty = e.touches[0].clientY; tlast = ty; tvel = 0; tt = performance.now(); this.touching = true;
      }, { passive: true });
      this.addEventListener('touchmove', (e) => {
        if (ty == null) return;
        const y = e.touches[0].clientY, now = performance.now();
        const dy = tlast - y;
        tvel = 0.8 * tvel + 0.2 * (dy / Math.max(1, now - tt));
        tlast = y; tt = now;
        if (e.cancelable) e.preventDefault();
        this.push(dy / (this.H * 0.75));
        clearTimeout(this.idleT);
      }, { passive: false });
      const tend = () => {
        if (ty == null) return;
        ty = null; this.touching = false; clearTimeout(this.idleT);
        this.settle(tvel);
      };
      this.addEventListener('touchend', tend);
      this.addEventListener('touchcancel', tend);

      this.onKey = (e) => {
        if (!this.engaged() || e.defaultPrevented) return;
        const tag = (e.composedPath()[0] || {}).tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && tag !== 'BUTTON')) {
          if (this.base < this.N) { e.preventDefault(); this.next(); }
        } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
          if (this.base > 0) { e.preventDefault(); this.prev(); }
        }
      };
      addEventListener('keydown', this.onKey);
    }

    emit(name, detail) { this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true })); }
  }

  TourPage.BALANCED = BALANCED;
  customElements.define('tour-page', TourPage);
})();
