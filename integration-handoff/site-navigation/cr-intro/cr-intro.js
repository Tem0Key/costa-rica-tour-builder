/*!
 * <cr-intro> — интро сайта: слоган собирается по словам из размытия → логотип → по краям
 * взлетают размытые фото → экран раскрывается от центральной линии, как шторки, открывая лендинг.
 * Без зависимостей (Web Animations API). Подключение: <script src="cr-intro.js"></script> и <cr-intro></cr-intro> в начале <body>.
 *
 * Атрибуты:  tagline="Почувствуйте жизнь в чистом виде"   logo="КОСТА-РИКА"   sub="PURA VIDA"
 *            split="tb" (по умолчанию: верх уезжает вверх, низ — вниз) | split="lr" (шторки влево и вправо)
 *            speed="1" (больше — быстрее)   once (показывать один раз за сессию)   no-fonts
 * Свойства:  el.images = ['url', …]  (фото для боковых карточек; по умолчанию — 8 фото Коста-Рики с Unsplash)
 * Методы:    el.play(), el.skip()   (Esc / Enter / пробел тоже пропускают)
 * Класс:     на <html> ставится .intro-revealed в момент раскрытия (и сразу, если интро пропущено через once)
 * События:   'introreveal' — шторки начали раскрываться (запускайте анимацию героя страницы)
 *            'introdone'   — интро закончилось и удалило себя
 */
(function () {
  if (customElements.get('cr-intro')) return;
  const FONT_URL = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,500&family=Inter:wght@500;700;800&display=swap';
  const IMAGES = [
    'https://images.unsplash.com/photo-1479170264478-1a7fa12b3405',
    'https://images.unsplash.com/photo-1611223156134-07ade11dfe6a',
    'https://images.unsplash.com/photo-1576758597367-2840b9dc1a2b',
    'https://images.unsplash.com/photo-1743252492792-ceb9ed4e497a',
    'https://images.unsplash.com/photo-1536709017021-ce8f99c17e38',
    'https://images.unsplash.com/photo-1668544732944-ac3f384f8e5f',
    'https://images.unsplash.com/photo-1580495024618-3fb7d34affbd',
    'https://images.unsplash.com/photo-1685816743223-25081c377e82'
  ];
  const CSS = `
:host{position:fixed;inset:0;z-index:2147483600;display:block;pointer-events:auto;
  --ci-paper:#F2EFE8; --ci-ink:#17150F; --ci-line:rgba(23,21,15,.12);
  --ci-serif:'Cormorant Garamond',Georgia,serif; --ci-sans:Inter,system-ui,sans-serif}
:host([hidden]){display:none}
*{box-sizing:border-box}
.half{position:absolute;background:var(--ci-paper);overflow:hidden;will-change:transform}
.layer{position:absolute}
.hair{position:absolute;background:var(--ci-line)}
.hair.v{left:50%;top:0;bottom:0;width:1px}
.hair.h{top:50%;left:0;right:0;height:1px}
.line{position:absolute;background:var(--ci-ink);opacity:0;z-index:3;transform-origin:50% 50%}
.line.v{left:50%;top:0;bottom:0;width:1px;margin-left:-.5px}
.line.h{top:50%;left:0;right:0;height:1px;margin-top:-.5px}
.rail{position:absolute;height:0;transform-origin:50% 0}
.strip{position:absolute;left:0;top:0;width:100%;display:flex;flex-direction:column;opacity:0;will-change:transform,filter}
.dot{position:absolute;width:3px;height:3px;border-radius:50%;background:var(--ci-ink);opacity:.35}
.mid{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:4;pointer-events:none;text-align:center;padding:0 24px}
.tag{font-family:var(--ci-serif);font-style:italic;font-weight:500;font-size:clamp(24px,3.4vw,44px);line-height:1.15;color:var(--ci-ink);letter-spacing:-.005em}
.tag span{display:inline-block;opacity:0;white-space:pre;will-change:transform,filter,opacity}
.logo{position:absolute;display:flex;flex-direction:column;align-items:center;gap:12px;opacity:0;will-change:filter,opacity,transform}
.logo b{font-family:var(--ci-sans);font-weight:800;font-size:clamp(30px,5.4vw,76px);letter-spacing:.2em;margin-right:-.2em;color:var(--ci-ink);line-height:1}
.logo i{font-style:normal;font-family:var(--ci-sans);font-weight:500;font-size:clamp(10px,1vw,12px);letter-spacing:.5em;margin-right:-.5em;color:rgba(23,21,15,.55)}
.card{flex:none;border-radius:10px;overflow:hidden;background:#cfc8b8;box-shadow:0 12px 30px rgba(0,0,0,.16)}
.card img{display:block;width:100%;height:100%;object-fit:cover}
.skip{position:absolute;right:22px;bottom:20px;z-index:6;border:none;background:none;font:500 11px var(--ci-sans);letter-spacing:.24em;color:rgba(23,21,15,.45);cursor:pointer;padding:10px}
.skip:hover{color:var(--ci-ink)}
.skip:focus-visible{outline:2px solid var(--ci-ink);outline-offset:2px}
`;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sized = (u, w) => /images\.unsplash\.com/.test(u || '') ? `${u.split('?')[0]}?w=${w}&q=70&auto=format&fit=crop` : u;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  class CrIntro extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      const st = el('style'); st.textContent = CSS; this.shadowRoot.append(st);
      this._images = IMAGES;
      this.anims = [];
    }
    get images() { return this._images.slice(); }
    set images(v) { if (Array.isArray(v) && v.length) this._images = v; }

    connectedCallback() {
      if (this.hasAttribute('once')) {
        try { if (sessionStorage.getItem('cr-intro-seen')) { this.finish(true); return; } sessionStorage.setItem('cr-intro-seen', '1'); } catch (_) {}
      }
      if (!this.hasAttribute('no-fonts') && !document.querySelector('link[data-ci-fonts]')) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONT_URL; l.dataset.ciFonts = ''; document.head.appendChild(l);
      }
      this.onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.skip(); } };
      document.addEventListener('keydown', this.onKey);
      this._ov = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      // даём странице и свойствам (images) установиться, затем стартуем
      requestAnimationFrame(() => requestAnimationFrame(() => this.play()));
    }
    disconnectedCallback() { this.anims.forEach((a) => { try { a.cancel(); } catch (_) {} }); }

    build() {
      const R = this.shadowRoot;
      [...R.querySelectorAll('.half,.line,.mid,.skip')].forEach((n) => n.remove());
      const W = innerWidth, H = innerHeight;
      this.W = W; this.H = H;
      this.mode = this.getAttribute('split') === 'lr' ? 'lr' : 'tb';     // tb — верх/низ (по умолчанию), lr — влево/вправо
      const tb = this.mode === 'tb';
      this.$a = el('div', 'half a'); this.$b = el('div', 'half b');
      Object.assign(this.$a.style, tb ? { left: 0, right: 0, top: 0, height: '50%' } : { top: 0, bottom: 0, left: 0, width: '50%' });
      Object.assign(this.$b.style, tb ? { left: 0, right: 0, bottom: 0, height: '50%' } : { top: 0, bottom: 0, right: 0, width: '50%' });
      // в каждой половине — одинаковая «сцена» во весь экран, сдвинутая так, что вместе они дают целую картинку
      this.strips = [];
      [this.$a, this.$b].forEach((half, hi) => {
        const layer = el('div', 'layer');
        Object.assign(layer.style, { width: W + 'px', height: H + 'px', left: (!tb && hi ? -W / 2 : 0) + 'px', top: (tb && hi ? -H / 2 : 0) + 'px' });
        if (!tb) layer.append(el('div', 'hair v'));   // в режиме верх/низ линия появляется только перед разрезом
        [[1, 1], [1, 0], [0, 1], [0, 0]].forEach(([t, l]) => {
          const d = el('div', 'dot'); d.style[t ? 'top' : 'bottom'] = '18px'; d.style[l ? 'left' : 'right'] = '18px'; layer.append(d);
        });
        this.buildStrips(layer);
        half.append(layer);
      });
      this.$line = el('div', 'line ' + (tb ? 'h' : 'v'));
      const mid = el('div', 'mid');
      this.$tag = el('div', 'tag');
      const words = (this.getAttribute('tagline') || 'Почувствуйте жизнь в чистом виде').split(/\s+/);
      this.$words = words.map((w, i) => { const s = el('span', null, w + (i < words.length - 1 ? ' ' : '')); this.$tag.append(s); return s; });
      this.$logo = el('div', 'logo');
      this.$logo.append(el('b', null, this.getAttribute('logo') || 'КОСТА-РИКА'));
      const sub = this.getAttribute('sub'); if (sub !== '') this.$logo.append(el('i', null, sub || 'PURA VIDA'));
      mid.append(this.$tag, this.$logo);
      const skip = el('button', 'skip', 'ПРОПУСТИТЬ'); skip.type = 'button';
      skip.addEventListener('click', () => this.skip());
      R.append(this.$a, this.$b, this.$line, mid, skip);
      this.$skip = skip;
    }
    /* две конечные «плёнки» под наклоном: кадры идут по порядку; левая едет вверх, правая — вниз.
       Шторки открываются, когда последний кадр обеих лент пересекает центр экрана. */
    buildStrips(layer) {
      const W = this.W, H = this.H, imgs = this._images;
      const tilt = Math.max(-60, Math.min(60, parseFloat(this.getAttribute('tilt') ?? '30') || 0));  // градусы от вертикали
      const rad = Math.abs(tilt) * Math.PI / 180;
      const cw = Math.round(Math.max(110, Math.min(300, W * 0.19)));
      const ch = Math.round(cw * 1.28), gap = Math.round(cw * 0.14);
      const D = (H / 2) / Math.cos(rad) + cw * 0.7;        // от центра до края экрана вдоль наклонной оси (+ запас)
      const n = imgs.length;
      const L = n * ch + (n - 1) * gap;
      this.rail = { D, L };
      const inset = Math.max(10, W * 0.045);
      [inset + cw / 2, W - inset - cw / 2].forEach((cx, side) => {
        const rail = el('div', 'rail');
        Object.assign(rail.style, { left: (cx - cw / 2) + 'px', top: H / 2 + 'px', width: cw + 'px', transform: `rotate(${tilt}deg)` });
        const strip = el('div', 'strip');
        strip.style.gap = gap + 'px';
        for (let k = 0; k < n; k++) {
          const c = el('div', 'card'); c.style.height = ch + 'px';
          const img = el('img'); img.alt = ''; img.decoding = 'async'; img.draggable = false;
          img.src = sized(imgs[(k + side * Math.floor(n / 2)) % n], 600);
          c.append(img); strip.append(c);
        }
        rail.append(strip); layer.append(rail);
        this.strips.push({ el: strip, side, dir: side ? 1 : -1 });   // -1 — вверх, +1 — вниз
      });
    }

    async play() {
      if (this.playing) return;
      this.playing = true;
      this.build();
      const sp = Math.max(0.25, parseFloat(this.getAttribute('speed')) || 1);
      const T = (ms) => ms / sp;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const A = (node, kf, opt) => { const a = node.animate(kf, { fill: 'both', ...opt }); this.anims.push(a); return a; };
      const E_OUT = 'cubic-bezier(.2,.7,.2,1)';

      if (reduce) {
        A(this.$logo, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
        await wait(1200); if (this.skipped) return;
        this.reveal(400); return;
      }

      // 1) слоган — по словам, из размытия
      this.$words.forEach((s, i) => A(s, [
        { opacity: 0, filter: 'blur(14px)', transform: 'translateY(10px)' },
        { opacity: 1, filter: 'blur(0px)', transform: 'translateY(0)' }
      ], { duration: T(700), delay: T(250 + i * 180), easing: E_OUT }));
      await wait(T(250 + this.$words.length * 180 + 600)); if (this.skipped) return;

      // 2) слоган растворяется → логотип
      this.$words.forEach((s, i) => A(s, [{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(10px)' }], { duration: T(420), delay: T(i * 40), easing: 'ease-in' }));
      await wait(T(380)); if (this.skipped) return;
      A(this.$logo, [
        { opacity: 0, filter: 'blur(16px)', transform: 'scale(1.06)' },
        { opacity: 1, filter: 'blur(0px)', transform: 'scale(1)' }
      ], { duration: T(800), easing: E_OUT });
      await wait(T(1050)); if (this.skipped) return;

      // 3) логотип уходит, по краям взлетают размытые фото, центральная линия темнеет
      // логотип остаётся на экране до самого раскрытия
      // ленты едут с постоянной скоростью: въезжают из-за края, и в момент, когда хвост пересекает центр, — разрез
      const { D, L } = this.rail;
      const toCenter = T(1900);                              // время до пересечения центра последним кадром
      const v = (D + L) / toCenter;                          // px/мс
      const total = (2 * D + L) / v;                         // доезжают до конца экрана уже вместе со шторками
      this.strips.forEach((st) => {
        const from = st.dir < 0 ? D : -D - L;               // вверх: голова у нижнего края; вниз — у верхнего
        const to = from + st.dir * (2 * D + L);
        A(st.el, [
          { transform: `translateY(${from}px)`, filter: 'blur(3px)', opacity: 0 },
          { opacity: 1, filter: 'blur(4px)', offset: 0.06 },
          { transform: `translateY(${to}px)`, filter: 'blur(3px)', opacity: 1 }
        ], { duration: total, delay: T(40), easing: 'linear' });
      });
      await wait(T(40) + toCenter); if (this.skipped) return;

      // 4) шторки
      this.reveal(T(1050));
    }

    reveal(dur) {
      if (this.revealing) return;
      this.revealing = true;
      document.documentElement.classList.add('intro-revealed');
      this.dispatchEvent(new CustomEvent('introreveal', { bubbles: true, composed: true }));
      document.documentElement.style.overflow = this._ov || '';
      const ease = 'cubic-bezier(.76,0,.2,1)';
      const A = (n, kf, o) => { const a = n.animate(kf, { fill: 'both', ...o }); this.anims.push(a); return a; };
      // линия разреза вспыхивает ровно в момент раскрытия и сразу гаснет
      const ax = this.mode === 'tb' ? 'scaleX' : 'scaleY';
      A(this.$line, [
        { opacity: 0, transform: `${ax}(.2)` },
        { opacity: 0.85, transform: `${ax}(1)`, offset: 0.35 },
        { opacity: 0, transform: `${ax}(1)` }
      ], { duration: dur * 0.4, easing: 'cubic-bezier(.2,.7,.2,1)' });
      // логотип уходит вместе с раскрытием
      if (this.$logo) A(this.$logo, [{ filter: 'blur(0px)', transform: 'scale(1)' }, { opacity: 0, filter: 'blur(10px)', transform: 'scale(1.04)' }], { duration: dur * 0.35, easing: 'ease-in' });
      const t = this.mode === 'tb' ? 'translateY' : 'translateX';
      A(this.$a, [{ transform: `${t}(0)` }, { transform: `${t}(-101%)` }], { duration: dur, easing: ease });
      A(this.$b, [{ transform: `${t}(0)` }, { transform: `${t}(101%)` }], { duration: dur, easing: ease });
      A(this.$skip, [{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.3 });
      this.style.pointerEvents = 'none';
      setTimeout(() => this.finish(false), dur + 60);
    }
    skip() {
      if (this.revealing) return;
      this.skipped = true;
      this.reveal(650);
    }
    finish(silent) {
      document.documentElement.classList.add('intro-revealed');
      document.removeEventListener('keydown', this.onKey);
      document.documentElement.style.overflow = this._ov || '';
      if (!silent) this.dispatchEvent(new CustomEvent('introdone', { bubbles: true, composed: true }));
      this.remove();
    }
  }
  customElements.define('cr-intro', CrIntro);
})();
