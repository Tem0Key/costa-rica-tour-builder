/*!
 * <cr-booklet> — книжка-буклет «Коста-Рика»: толстые страницы в CSS 3D, листание,
 * раскрытие страницы на весь экран с историей и фактами снизу.
 * Без зависимостей. Подключение: <script src="cr-booklet.js" defer></script>
 *
 * Данные:   el.chapters = [{ id, title, kicker, image, credit, place, accent, lead, facts:[{value,label}], body:[...] }]
 *           (по умолчанию — 8 глав о Коста-Рике)
 *           el.book = { title, subtitle, eyebrow, introTitle, introText, endTitle, backQuote }
 * Методы:   el.next(), el.prev(), el.goTo(chapterIndex), el.openChapter(index), el.closeChapter()
 * События:  'chapteropen' { chapter, index }, 'chapterclose' { chapter, index }, 'pagechange' { spread, total }
 * Атрибуты: no-fonts
 */
(function () {
  if (customElements.get('cr-booklet')) return;

  const FONT_URL = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;700&display=swap';

  /* ---------- содержание по умолчанию (факты сверены с источниками, см. README) ---------- */
  const DEFAULT_BOOK = {
    eyebrow: 'КАРМАННЫЙ ПУТЕВОДИТЕЛЬ',
    title: 'Коста-Рика',
    subtitle: 'Восемь причин поехать — и остаться подольше',
    introTitle: 'Как читать эту книгу',
    introText: 'Тяните страницу мышкой или пальцем — как настоящую, или листайте стрелками и клавишами ← →. Нажмите на любую страницу — она раскроется на весь экран, а ниже появится её история.',
    endTitle: 'Фотографии',
    backQuote: 'Pura vida.'
  };

  const DEFAULT_CHAPTERS = [
    {
      id: 'nature', title: 'Природа', accent: '#8DBF73',
      kicker: 'Пять процентов жизни на планете — на крошечном клочке суши.',
      image: 'https://images.unsplash.com/photo-1479170264478-1a7fa12b3405',
      credit: 'Kyle Myburgh / Unsplash', place: 'Национальный парк «Вулкан Ареналь»',
      lead: 'Коста-Рика чуть меньше Латвии, но в её лесах, реках и на побережьях живёт около полумиллиона видов — один из самых плотных узлов жизни на Земле.',
      facts: [
        { value: '≈6 %', label: 'мирового биоразнообразия' },
        { value: '>50 %', label: 'территории покрыто лесом' },
        { value: '¼', label: 'суши под охраной: парки, резерваты, убежища' }
      ],
      body: [
        'Ещё в середине XX века страна стремительно теряла леса под пастбища. Сегодня её называют первой тропической страной, которой удалось развернуть вырубку вспять: лес снова занимает больше половины территории.',
        'Секрет разнообразия — в географии. Узкий перешеек между двумя океанами, горы до 3 800 метров и множество климатических зон: от сухих лесов Гуанакасте до влажных равнин Карибского побережья.'
      ]
    },
    {
      id: 'volcano', title: 'Вулканы', accent: '#E07A4B',
      kicker: 'Земля здесь до сих пор дышит.',
      image: 'https://images.unsplash.com/photo-1611223156134-07ade11dfe6a',
      credit: 'Fabio Fistarol / Unsplash', place: 'Вулкан Ареналь, Алахуэла',
      lead: 'Ареналь веками считали потухшим, пока 29 июля 1968 года он не проснулся и не уничтожил деревушку Табакон. Следующие 42 года он почти не затихал.',
      facts: [
        { value: '1 670 м', label: 'высота Ареналя — почти идеальный конус' },
        { value: '42 года', label: 'непрерывной активности: 1968–2010' },
        { value: '7', label: 'исторически активных вулканов в стране' }
      ],
      body: [
        'Ареналь — самый молодой вулкан Коста-Рики, ему около 7 000 лет. С 2010 года он спит, но вокруг по-прежнему бьют горячие источники.',
        'Поас, Ирасу, Турриальба, Ринкон-де-ла-Вьеха — вместе с Ареналем они входят в семёрку исторически активных вулканов. Вулканическая цепь работает и на страну: геотермальные станции дают часть её почти полностью «зелёного» электричества.'
      ]
    },
    {
      id: 'coffee', title: 'Кофе', accent: '#C98A5A',
      kicker: 'Золотое зерно, собранное вручную.',
      image: 'https://images.unsplash.com/photo-1576758597367-2840b9dc1a2b',
      credit: 'Chalo Garcia / Unsplash', place: 'Плантация Doka Estate, Алахуэла',
      lead: 'Кофе пришёл в Центральную долину в 1779 году — и прижился так, что на два столетия стал главным двигателем экономики страны.',
      facts: [
        { value: '1779', label: 'год первых посадок кофе' },
        { value: '1,2–1,8 км', label: 'высота, на которой растут плантации' },
        { value: '30 лет', label: 'действовал запрет на робусту — только арабика' }
      ],
      body: [
        'Вулканическая почва, высота и мягкий климат Центральной долины идеально подходят арабике. Чтобы защитить репутацию, страна около тридцати лет запрещала сажать более дешёвую робусту. Запрет сняли в 2018-м, но кофе здесь по-прежнему почти полностью арабика.',
        'Ягоды собирают вручную, выбирая только спелые. Попробуйте кофе из чорреадора — традиционной деревянной подставки с тканевым фильтром.'
      ]
    },
    {
      id: 'wildlife', title: 'Животные', accent: '#D8B44A',
      kicker: 'Кто-то здесь никуда не спешит.',
      image: 'https://images.unsplash.com/photo-1743252492792-ceb9ed4e497a',
      credit: 'Aleksandar Popovski / Unsplash', place: 'Провинция Лимон',
      lead: 'Ленивец — главный символ страны, с 2021 года официально. Их здесь два вида: двупалый ленивец Гофмана и бурогорлый трёхпалый.',
      facts: [
        { value: '≈950', label: 'видов птиц в национальном списке' },
        { value: '52', label: 'вида колибри' },
        { value: '2', label: 'вида ленивцев' }
      ],
      body: [
        'В кронах — туканы, ара и обезьяны-ревуны, на тропах — носухи, а ночью на листьях просыпаются красноглазые квакши.',
        'Лучшее время для встреч — раннее утро. Возьмите гида: он заметит ленивца там, где вы увидите только листву.'
      ]
    },
    {
      id: 'beaches', title: 'Пляжи', accent: '#4FB6C8',
      kicker: 'Два океана в одной поездке.',
      image: 'https://images.unsplash.com/photo-1536709017021-ce8f99c17e38',
      credit: 'Atanas Malamov / Unsplash', place: 'Мануэль-Антонио, Пунтаренас',
      lead: 'Утром — Тихий океан, через день — Карибское море. Страна узкая, и оба побережья легко уместить в одну поездку.',
      facts: [
        { value: '1 200+ км', label: 'побережья на двух океанах' },
        { value: '×10', label: 'морская территория больше сухопутной' },
        { value: '5 из 7', label: 'видов морских черепах гнездятся на пляжах страны' }
      ],
      body: [
        'Тихоокеанская сторона — это закаты, сёрф и национальный парк Мануэль-Антонио, где джунгли спускаются прямо к белому песку.',
        'Карибская — ритм регги, кокосовые пальмы и Тортугеро, крупнейшее в Западном полушарии место гнездования зелёных черепах.'
      ]
    },
    {
      id: 'celeste', title: 'Рио-Селесте', accent: '#6FD0E6',
      kicker: 'Река, которую будто покрасили небом.',
      image: 'https://images.unsplash.com/photo-1668544732944-ac3f384f8e5f',
      credit: 'Victor Larracuente / Unsplash', place: 'Национальный парк «Вулкан Тенорио»',
      lead: 'Две совершенно прозрачные речки сливаются — и с этого места вода становится небесно-голубой. Местная легенда говорит, что боги мыли здесь кисти, раскрасив небо.',
      facts: [
        { value: '2', label: 'бесцветных потока дают голубую реку' },
        { value: '2013', label: 'учёные объяснили её цвет' },
        { value: 'дек–апр', label: 'сухой сезон — цвет ярче всего' }
      ],
      body: [
        'Учёные Университета Коста-Рики выяснили: дело не в красителях. При смешении кислого ручья Кебрада-Агриа и реки Буэнависта образуются крошечные частицы алюмосиликатов. Они рассеивают солнечный свет — и мы видим голубой.',
        'Купаться в реке на территории парка запрещено, зато тропа к водопаду ведёт через густой влажный лес.'
      ]
    },
    {
      id: 'cloudforest', title: 'Облачный лес', accent: '#9CC1AE',
      kicker: 'Лес, который пьёт облака.',
      image: 'https://images.unsplash.com/photo-1580495024618-3fb7d34affbd',
      credit: 'James Ting / Unsplash', place: 'Монтеверде, Пунтаренас',
      lead: 'В Монтеверде облака проходят прямо сквозь кроны. Деревья обрастают мхом, орхидеями и бромелиями, а туман поит лес почти наравне с дождём.',
      facts: [
        { value: '1972', label: 'год основания резервата Монтеверде' },
        { value: 'до 40 %', label: 'воды лес получает прямо из тумана' },
        { value: '≈1 500 м', label: 'над уровнем моря' }
      ],
      body: [
        'Резерват появился в 1972 году. Его создали квакеры, переселившиеся сюда из США, вместе с природоохранными организациями.',
        'Лучший способ увидеть лес — подвесные мосты над кронами: идёшь сквозь туман на уровне птиц. Здесь живёт квезаль — одна из самых красивых птиц Америки.'
      ]
    },
    {
      id: 'puravida', title: 'Pura vida', accent: '#F2B544',
      kicker: 'Не фраза — способ жить.',
      image: 'https://images.unsplash.com/photo-1685816743223-25081c377e82',
      credit: 'Maria Belen Toso / Unsplash', place: 'Санта-Тереса, полуостров Никоя',
      lead: '«Pura vida» здесь говорят вместо «привет», «спасибо» и «всё хорошо». Это короткое «чистая жизнь» объясняет страну лучше любого путеводителя.',
      facts: [
        { value: '1948', label: 'год, когда страна отменила армию' },
        { value: '98,6 %', label: 'электричества в 2025 году — из возобновляемых источников' },
        { value: '1 из 5', label: '«голубых зон» долголетия — полуостров Никоя' }
      ],
      body: [
        'Деньги, которые могли бы уйти на армию, страна вложила в образование, здравоохранение и охрану природы.',
        'На полуострове Никоя живёт одно из самых долгоживущих сообществ планеты, а закат в Санта-Тересе каждый вечер собирает на берегу весь посёлок.'
      ]
    }
  ];

  const LABELS = {
    chapter: 'ГЛАВА', cover: 'Обложка', end: 'Конец', back: 'Задняя обложка', contents: 'СОДЕРЖАНИЕ',
    prev: 'Предыдущая страница', next: 'Следующая страница', close: 'Закрыть', open: 'Открыть',
    hint: 'Нажмите на страницу, чтобы читать · тяните страницу мышкой или пальцем, чтобы листать',
    tapCover: 'Нажмите, чтобы открыть', tapBack: 'Нажмите, чтобы закрыть книгу',
    photo: 'ФОТО', place: 'МЕСТО', scroll: 'Листайте вниз', nextCh: 'Дальше', prevCh: 'Назад'
  };

  /* ---------- стили ---------- */
  const CSS = `
:host{display:block;position:relative;height:640px;min-height:420px;overflow:hidden;
  --cb-bg:#0B0E13; --cb-bg2:#141A24; --cb-text:#E8ECF2; --cb-muted:#9AA3B4; --cb-dim:#6B7487; --cb-line:#222A38;
  --cb-cloth:#22382B; --cb-cloth2:#1A2C21; --cb-gold:#E6D3A3; --cb-paper:#EFE8DA; --cb-ink:#22201B; --cb-edge:#D9CFBA;
  --cb-serif:'Cormorant Garamond',Georgia,serif; --cb-sans:Inter,system-ui,sans-serif; --cb-mono:'JetBrains Mono',ui-monospace,monospace}
*{box-sizing:border-box}
.root{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,var(--cb-bg2) 0%,var(--cb-bg) 70%);color:var(--cb-text);font-family:var(--cb-sans);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;user-select:none;-webkit-user-select:none}
.stage{position:relative;outline:none;cursor:grab;touch-action:pan-y;-webkit-tap-highlight-color:transparent;transition:transform .75s cubic-bezier(.7,0,.2,1),opacity .6s,filter .6s}
.stage:focus-visible{outline:2px solid var(--cb-gold);outline-offset:8px;border-radius:6px}
.stage.away{transform:scale(1.22);opacity:0;filter:blur(6px);pointer-events:none}
.scene{position:relative;perspective:2600px;perspective-origin:50% 40%}
.floor{position:absolute;left:50%;bottom:-26px;height:40px;border-radius:50%;background:radial-gradient(ellipse at center,rgba(0,0,0,.55),transparent 70%);
  transform:translateX(-50%);transition:width .9s cubic-bezier(.45,.05,.25,1),transform .9s cubic-bezier(.45,.05,.25,1);pointer-events:none}
.book{position:relative;transform-style:preserve-3d;transition:transform .9s cubic-bezier(.45,.05,.25,1)}
.leaf{position:absolute;top:0;transform-style:preserve-3d;transform-origin:0 50%;transition:transform .9s cubic-bezier(.45,.05,.25,1)}
.leaf.instant,.book.instant{transition:none}
.face{position:absolute;inset:0;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:#11161E}
.face.back{transform:rotateY(180deg)}
.face::after{content:'';position:absolute;inset:0;pointer-events:none}
.face.front::after{background:linear-gradient(90deg,rgba(0,0,0,.38) 0%,rgba(0,0,0,.08) 5%,transparent 12%)}
.face.back::after{background:linear-gradient(270deg,rgba(0,0,0,.38) 0%,rgba(0,0,0,.08) 5%,transparent 12%)}
.face .turn{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;z-index:3}
.leaf.turning .turn{animation:cbTurn .9s ease-in-out}
@keyframes cbTurn{0%{opacity:0}50%{opacity:.35}100%{opacity:0}}
.edge{position:absolute;top:0;height:100%;background:repeating-linear-gradient(90deg,var(--cb-edge) 0 1px,#C9BEA6 1px 2px)}
.leaf.coverleaf .edge{background:var(--cb-cloth2)}
/* фото-страница */
.ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.pshade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,8,10,.62) 0%,rgba(6,8,10,.18) 34%,transparent 55%,rgba(6,8,10,.25) 100%)}
.ptxt{position:absolute;left:8%;right:8%;top:7%;display:flex;flex-direction:column;gap:calc(6px * var(--k))}
.pn{font-family:var(--cb-mono);font-size:calc(10px * var(--k));letter-spacing:.2em;color:rgba(255,255,255,.72)}
.ptxt h3{margin:0;font-family:var(--cb-serif);font-weight:600;font-size:calc(34px * var(--k));line-height:1;color:#fff;text-shadow:0 2px 18px rgba(0,0,0,.35)}
.ptxt p{margin:0;font-size:calc(12.5px * var(--k));line-height:1.4;color:rgba(255,255,255,.86);max-width:90%;text-shadow:0 1px 10px rgba(0,0,0,.4)}
.pfoot{position:absolute;left:8%;bottom:5%;font-family:var(--cb-mono);font-size:calc(9px * var(--k));letter-spacing:.16em;color:rgba(255,255,255,.6)}
/* обложка */
.cloth{background:
  repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 1px,transparent 1px 3px),
  repeating-linear-gradient(90deg,rgba(0,0,0,.05) 0 1px,transparent 1px 3px),
  radial-gradient(ellipse at 30% 20%,#2C4637,var(--cb-cloth) 55%,var(--cb-cloth2))}
.cov{position:absolute;inset:0;padding:12% 10%;display:flex;flex-direction:column;color:var(--cb-gold)}
.cov .ey{font-family:var(--cb-mono);font-size:calc(9.5px * var(--k));letter-spacing:.24em;opacity:.75}
.cov h1{margin:auto 0 0;font-family:var(--cb-serif);font-weight:600;font-size:calc(52px * var(--k));line-height:.95}
.cov p{margin:calc(14px * var(--k)) 0 0;font-family:var(--cb-serif);font-style:italic;font-size:calc(19px * var(--k));line-height:1.25;opacity:.9}
.cov .rule{width:34%;height:1px;background:currentColor;opacity:.45;margin-top:calc(22px * var(--k))}
.cov .tap{margin-top:calc(14px * var(--k));font-family:var(--cb-mono);font-size:calc(9px * var(--k));letter-spacing:.18em;opacity:.55}
.backq{align-items:center;justify-content:center;text-align:center}
.backq h2{margin:0;font-family:var(--cb-serif);font-style:italic;font-weight:500;font-size:calc(46px * var(--k))}
/* бумажные страницы */
.paper{background:radial-gradient(ellipse at 50% 30%,#F5EFE3,var(--cb-paper) 70%,#E4DCCB);color:var(--cb-ink)}
.pp{position:absolute;inset:0;padding:11% 10%;display:flex;flex-direction:column;gap:calc(12px * var(--k))}
.pp .ey{font-family:var(--cb-mono);font-size:calc(9px * var(--k));letter-spacing:.22em;color:#7A715F}
.pp h2{margin:0;font-family:var(--cb-serif);font-weight:600;font-size:calc(30px * var(--k));line-height:1.05}
.pp p{margin:0;font-family:var(--cb-serif);font-size:calc(15.5px * var(--k));line-height:1.4;color:#3C382F}
.toc{list-style:none;margin:calc(4px * var(--k)) 0 0;padding:0;display:flex;flex-direction:column;gap:calc(5px * var(--k))}
.toc li{display:flex;align-items:baseline;gap:8px;font-family:var(--cb-serif);font-size:calc(16px * var(--k))}
.toc li span:first-child{font-family:var(--cb-mono);font-size:calc(9px * var(--k));color:#8A806B;width:1.8em}
.toc li i{flex:1;border-bottom:1px dotted #B8AD96;transform:translateY(-3px)}
.credits{font-family:var(--cb-mono)!important;font-size:calc(9.5px * var(--k))!important;line-height:1.75!important;letter-spacing:.04em;color:#5C564A!important}
.orn{margin-top:auto;font-family:var(--cb-serif);font-style:italic;font-size:calc(22px * var(--k));color:#6E6553}
/* навигация */
.nav{display:flex;align-items:center;gap:14px}
.nb{width:44px;height:44px;border-radius:50%;border:1px solid var(--cb-line);background:rgba(18,23,34,.7);color:var(--cb-text);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;transition:border-color .2s,opacity .2s}
.nb:hover{border-color:var(--cb-gold)}
.nb:disabled{opacity:.3;cursor:default}
.nb:focus-visible,.cl:focus-visible,.sn:focus-visible{outline:2px solid var(--cb-gold);outline-offset:2px}
.cnt{min-width:120px;text-align:center;font-family:var(--cb-mono);font-size:11px;letter-spacing:.18em;color:var(--cb-muted)}
.hint{font-size:12px;color:var(--cb-dim);text-align:center;padding:0 16px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* история на весь экран */
.story{position:fixed;inset:0;z-index:2147483000;display:none}
.story.on{display:block}
.hero{position:fixed;overflow:hidden;background:#0B0E13;will-change:left,top,width,height}
.hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;transform-origin:50% 40%}
.hero .hfull{opacity:0;transition:opacity .5s}
.hero .hfull.ok{opacity:1}
.hero .hdim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,7,10,.35) 0%,transparent 30%,transparent 50%,rgba(5,7,10,.7) 100%);opacity:0;transition:opacity .6s}
.story.open .hero .hdim{opacity:1}
.htxt{position:absolute;left:clamp(20px,6vw,88px);bottom:calc(38vh + 28px);right:20px;opacity:0;transform:translateY(16px);transition:opacity .6s .15s,transform .8s cubic-bezier(.2,.8,.2,1) .15s}
.story.open .htxt{opacity:1;transform:none}
.htxt .k{font-family:var(--cb-mono);font-size:11px;letter-spacing:.26em;color:rgba(255,255,255,.75)}
.htxt h1{margin:8px 0 0;font-family:var(--cb-serif);font-weight:600;font-size:clamp(46px,8vw,104px);line-height:.95;color:#fff;text-shadow:0 4px 30px rgba(0,0,0,.35)}
.htxt p{margin:10px 0 0;font-family:var(--cb-serif);font-style:italic;font-size:clamp(18px,2.2vw,26px);color:rgba(255,255,255,.9);max-width:640px}
.sv{position:fixed;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.gap{height:62vh}
.sheet{position:relative;min-height:100vh;background:#0E1114;border-radius:28px 28px 0 0;box-shadow:0 -20px 60px rgba(0,0,0,.45);
  transform:translateY(100vh);transition:transform .95s cubic-bezier(.2,.85,.2,1)}
.story.open .sheet{transform:none}
.story.closing .sheet{transition:transform .45s cubic-bezier(.6,0,.8,.4);transform:translateY(100vh)}
.grab{width:44px;height:4px;border-radius:2px;background:#2A3140;margin:12px auto 0}
.sin{max-width:760px;margin:0 auto;padding:clamp(28px,5vw,56px) clamp(20px,5vw,40px) 80px;transition:opacity .25s}
.sin.fade{opacity:0}
.sk{font-family:var(--cb-mono);font-size:11px;letter-spacing:.24em;color:var(--acc)}
.st{margin:10px 0 0;font-family:var(--cb-serif);font-weight:600;font-size:clamp(40px,6vw,64px);line-height:1;color:#F2EEE6}
.sl{margin:22px 0 0;font-family:var(--cb-serif);font-style:italic;font-weight:500;font-size:clamp(21px,2.6vw,28px);line-height:1.38;color:#E9E2D3}
.facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:36px 0 8px;padding:26px 0;border-top:1px solid #20262F;border-bottom:1px solid #20262F}
.fv{font-family:var(--cb-serif);font-weight:600;font-size:clamp(28px,3.6vw,42px);line-height:1.02;color:var(--acc);overflow-wrap:anywhere}
.fl{margin-top:8px;font-size:13px;line-height:1.45;color:var(--cb-muted)}
.sb p{margin:22px 0 0;font-size:16.5px;line-height:1.75;color:#C8CED8}
.meta{display:flex;flex-wrap:wrap;gap:8px 28px;margin-top:34px;font-family:var(--cb-mono);font-size:10.5px;letter-spacing:.14em;color:var(--cb-dim)}
.meta b{font-weight:500;color:var(--cb-muted)}
.snav{display:flex;justify-content:space-between;gap:12px;margin-top:44px}
.sn{flex:1;display:flex;flex-direction:column;gap:6px;padding:16px 18px;border-radius:14px;border:1px solid #20262F;background:#12161B;color:var(--cb-text);cursor:pointer;text-align:left;font:inherit;transition:border-color .2s}
.sn:hover{border-color:var(--acc)}
.sn.r{text-align:right}
.sn span{font-family:var(--cb-mono);font-size:10px;letter-spacing:.2em;color:var(--cb-dim)}
.sn b{font-family:var(--cb-serif);font-size:22px;font-weight:600}
.sn[hidden]{visibility:hidden;display:flex}
.cl{position:fixed;top:18px;right:18px;z-index:5;width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(10,12,16,.45);
  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;opacity:0;transition:opacity .4s .3s}
.story.open .cl{opacity:1}
.story.closing .cl{opacity:0;transition-delay:0s}
.cue{position:fixed;left:50%;bottom:calc(38vh - 46px);transform:translateX(-50%);font-family:var(--cb-mono);font-size:10px;letter-spacing:.22em;color:rgba(255,255,255,.7);opacity:0;transition:opacity .4s;pointer-events:none}
@media (max-width:640px){.facts{grid-template-columns:1fr;gap:20px}.snav{flex-direction:column}.sn.r{text-align:left}}
@media (prefers-reduced-motion:reduce){.leaf,.book,.stage,.sheet,.htxt{transition-duration:.01s!important}.leaf.turning .turn{animation:none}}
`;

  const ICON = {
    left: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    right: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const pad = (n) => String(n).padStart(2, '0');
  const sized = (url, w) => /images\.unsplash\.com/.test(url || '') ? `${url.split('?')[0]}?w=${w}&q=80&auto=format&fit=crop` : url;
  const EASE_MS = 900;

  class CrBooklet extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      const st = el('style'); st.textContent = CSS; this.shadowRoot.append(st);
      this._chapters = DEFAULT_CHAPTERS;
      this._book = { ...DEFAULT_BOOK };
      this._labels = { ...LABELS };
      this.f = 0;                 // сколько листов перевёрнуто
      this.busy = 0;
      this.openIdx = -1;
      this.buildShell();
    }

    /* ---------- API ---------- */
    get chapters() { return this._chapters.slice(); }
    set chapters(v) { this._chapters = Array.isArray(v) && v.length ? v : DEFAULT_CHAPTERS; this.f = 0; this.buildLeaves(); }
    get book() { return { ...this._book }; }
    set book(v) { this._book = { ...DEFAULT_BOOK, ...(v || {}) }; this.buildLeaves(); }
    get labels() { return { ...this._labels }; }
    set labels(v) { this._labels = { ...LABELS, ...(v || {}) }; this.buildLeaves(); }
    next() { this.flipTo(this.f + 1); }
    prev() { this.flipTo(this.f - 1); }
    goTo(i) { const f = this.spreadOf(i); if (f != null) this.flipTo(f, true); }
    openChapter(i) {
      if (!this._chapters[i]) return;
      const f = this.spreadOf(i);
      if (f !== this.f) { this.setSpread(f); }
      requestAnimationFrame(() => this.openStory(i));
    }
    closeChapter() { this.closeStory(); }

    /* ---------- жизненный цикл ---------- */
    connectedCallback() {
      if (!this.hasAttribute('no-fonts') && !document.querySelector('link[data-cb-fonts]')) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONT_URL; l.dataset.cbFonts = '';
        document.head.appendChild(l);
      }
      if (!this.leaves) this.buildLeaves();
      this.ro = new ResizeObserver(() => this.layout());
      this.ro.observe(this);
      this.onKey = (e) => { if (this.openIdx >= 0 && e.key === 'Escape') { e.preventDefault(); this.closeStory(); } };
      document.addEventListener('keydown', this.onKey);
    }
    disconnectedCallback() {
      if (this.ro) this.ro.disconnect();
      document.removeEventListener('keydown', this.onKey);
      if (this.openIdx >= 0) this.unlockScroll();
    }

    /* ---------- каркас ---------- */
    buildShell() {
      const $ = this.$ = {};
      $.root = el('div', 'root');
      $.stage = el('div', 'stage'); $.stage.tabIndex = 0; $.stage.setAttribute('role', 'group');
      $.scene = el('div', 'scene');
      $.floor = el('div', 'floor');
      $.book = el('div', 'book');
      $.scene.append($.floor, $.book);
      $.stage.append($.scene);
      const nav = el('div', 'nav');
      $.prev = el('button', 'nb'); $.prev.type = 'button'; $.prev.innerHTML = ICON.left;
      $.next = el('button', 'nb'); $.next.type = 'button'; $.next.innerHTML = ICON.right;
      $.cnt = el('div', 'cnt'); $.cnt.setAttribute('aria-live', 'polite');
      nav.append($.prev, $.cnt, $.next);
      $.hint = el('div', 'hint');
      $.srList = el('div', 'sr');
      $.root.append($.stage, nav, $.hint, $.srList);

      // история
      $.story = el('div', 'story'); $.story.setAttribute('role', 'dialog'); $.story.setAttribute('aria-modal', 'true');
      $.hero = el('div', 'hero');
      $.hThumb = el('img'); $.hThumb.alt = '';
      $.hFull = el('img', 'hfull'); $.hFull.alt = '';
      $.hDim = el('div', 'hdim');
      $.htxt = el('div', 'htxt'); $.hk = el('div', 'k'); $.hh = el('h1'); $.hp = el('p'); $.htxt.append($.hk, $.hh, $.hp);
      $.hero.append($.hThumb, $.hFull, $.hDim, $.htxt);
      $.sv = el('div', 'sv');
      const gap = el('div', 'gap');
      $.sheet = el('article', 'sheet');
      $.sheet.append(el('div', 'grab'));
      $.sin = el('div', 'sin'); $.sheet.append($.sin);
      $.sv.append(gap, $.sheet);
      $.cue = el('div', 'cue');
      $.cl = el('button', 'cl'); $.cl.type = 'button'; $.cl.innerHTML = ICON.x;
      $.story.append($.hero, $.sv, $.cue, $.cl);

      this.shadowRoot.append($.root, $.story);
      this.bind();
    }

    /* последовательность страниц: [вступление, главы…, конец]; чётная длина */
    pages() {
      const P = [{ kind: 'intro' }, ...this._chapters.map((c, i) => ({ kind: 'ch', i })), { kind: 'end' }];
      if (P.length % 2) P.splice(P.length - 1, 0, { kind: 'blank' });
      return P;
    }
    spreadOf(i) { const j = this.pages().findIndex((p) => p.kind === 'ch' && p.i === i); if (j < 0) return null; return j % 2 ? (j + 1) / 2 : j / 2 + 1; }

    buildLeaves() {
      const L = this._labels;
      const P = this.pages();
      this.P = P;
      const defs = [{ front: { kind: 'cover' }, back: P[0], cover: true }];
      for (let k = 1; 2 * k <= P.length - 2; k++) defs.push({ front: P[2 * k - 1], back: P[2 * k] });
      defs.push({ front: P[P.length - 1], back: { kind: 'backcover' }, cover: true });
      this.n = defs.length;
      this.f = Math.max(0, Math.min(this.f, this.n));
      this.$.book.textContent = '';
      this.leaves = defs.map((d, i) => {
        const leaf = el('div', 'leaf' + (d.cover ? ' coverleaf' : ''));
        const front = this.makeFace(d.front, 'front'), back = this.makeFace(d.back, 'back');
        const edge = el('div', 'edge');
        leaf.append(front, back, edge);
        this.$.book.append(leaf);
        return { el: leaf, front, back, edge, def: d, i };
      });
      // скрытые кнопки для экранного диктора
      this.$.srList.textContent = '';
      this._chapters.forEach((c, i) => {
        const b = el('button', null, `${L.open}: ${c.title}`); b.type = 'button'; b.tabIndex = -1;
        b.addEventListener('click', () => this.openChapter(i));
        this.$.srList.append(b);
      });
      this.$.hint.textContent = L.hint;
      this.$.prev.setAttribute('aria-label', L.prev); this.$.next.setAttribute('aria-label', L.next);
      this.$.cl.setAttribute('aria-label', L.close);
      this.$.cue.textContent = L.scroll.toUpperCase() + ' ↓';
      this.layout(true);
    }

    makeFace(p, side) {
      const L = this._labels, B = this._book;
      const face = el('div', 'face ' + side);
      if (!p) return face;
      if (p.kind === 'cover' || p.kind === 'backcover') {
        face.classList.add('cloth');
        const c = el('div', 'cov' + (p.kind === 'backcover' ? ' backq' : ''));
        if (p.kind === 'cover') {
          c.append(el('div', 'ey', B.eyebrow), el('h1', null, B.title), el('p', null, B.subtitle), el('div', 'rule'), el('div', 'tap', L.tapCover.toUpperCase()));
        } else {
          c.append(el('h2', null, B.backQuote), el('div', 'tap', L.tapBack.toUpperCase()));
          c.lastChild.style.marginTop = '18px';
        }
        face.append(c);
      } else if (p.kind === 'ch') {
        const ch = this._chapters[p.i];
        const img = el('img', 'ph'); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
        img.src = sized(ch.image, 900);
        const shade = el('div', 'pshade');
        const t = el('div', 'ptxt');
        t.append(el('span', 'pn', pad(p.i + 1)), el('h3', null, ch.title), el('p', null, ch.kicker || ''));
        face.append(img, shade, t);
        if (ch.place) face.append(el('div', 'pfoot', ch.place.toUpperCase()));
        face.dataset.ch = p.i;
      } else {
        face.classList.add('paper');
        const pp = el('div', 'pp');
        if (p.kind === 'intro') {
          pp.append(el('div', 'ey', L.contents), el('h2', null, B.introTitle), el('p', null, B.introText));
          const ol = el('ul', 'toc');
          this._chapters.forEach((c, i) => { const li = el('li'); li.append(el('span', null, pad(i + 1)), el('span', null, c.title), el('i')); ol.append(li); });
          pp.append(ol);
        } else if (p.kind === 'end') {
          pp.append(el('div', 'ey', L.photo), el('h2', null, B.endTitle));
          const cr = el('p', 'credits');
          cr.textContent = this._chapters.map((c, i) => `${pad(i + 1)} ${c.title} — ${c.credit || ''}`).join('\n');
          cr.style.whiteSpace = 'pre-line';
          pp.append(cr, el('div', 'orn', B.backQuote));
        } else {
          pp.append(el('div', 'orn', B.backQuote));
        }
        face.append(pp);
      }
      face.append(el('div', 'turn'));
      return face;
    }

    /* ---------- геометрия ---------- */
    layout(instant) {
      if (!this.leaves) return;
      const r = this.getBoundingClientRect();
      const aw = Math.max(260, (r.width || 800) - 32), ah = Math.max(260, (r.height || 640) - 130);
      const H = Math.round(Math.min(ah, 600, (aw / 2) / 0.72));
      const W = Math.round(H * 0.72);
      const T = Math.max(4, Math.round(H / 64));
      this.W = W; this.H = H; this.T = T;
      const $ = this.$;
      $.scene.style.width = 2 * W + 'px'; $.scene.style.height = H + 'px';
      $.book.style.width = 2 * W + 'px'; $.book.style.height = H + 'px';
      $.root.style.setProperty('--k', (H / 520).toFixed(3));
      this.leaves.forEach((lf) => {
        const t = lf.def.cover ? T + 2 : T;
        Object.assign(lf.el.style, { left: W + 'px', width: W + 'px', height: H + 'px' });
        lf.front.style.transform = `translateZ(${t / 2}px)`;
        lf.back.style.transform = `rotateY(180deg) translateZ(${t / 2}px)`;
        Object.assign(lf.edge.style, { left: W - t / 2 + 'px', width: t + 'px', transform: `rotateY(90deg)` });
      });
      this.apply(instant);
    }
    leafTransform(i, flipped) { return this.leafAt(i, flipped ? 1 : 0); }
    /* p: 0 — лист лежит справа, 1 — перевёрнут налево; промежуточные значения — во время перетаскивания */
    leafAt(i, p) {
      const gap = this.T + 1.5, zU = (this.n - 1 - i) * gap, zF = -i * gap;
      return `rotateY(${(-180 * p).toFixed(2)}deg) translateZ(${(zU + (zF - zU) * p).toFixed(1)}px)`;
    }
    bookParams(f) {
      const W = this.W;
      if (f <= 0) return { tx: -W / 2, rx: 6, ry: -16 };
      if (f >= this.n) return { tx: W / 2, rx: 6, ry: 16 };
      return { tx: 0, rx: 7, ry: 0 };
    }
    bookTransform(pr) {
      const b = pr || this.bookParams(this.f);
      return `translateX(${b.tx.toFixed(1)}px) rotateX(${b.rx.toFixed(2)}deg) rotateY(${b.ry.toFixed(2)}deg)`;
    }
    apply(instant) {
      const $ = this.$;
      [$.book, ...this.leaves.map((l) => l.el)].forEach((n) => n.classList.toggle('instant', !!instant));
      $.book.style.transform = this.bookTransform();
      const closed = this.f === 0 || this.f >= this.n;
      $.floor.style.width = (closed ? this.W * 1.05 : this.W * 2.1) + 'px';
      $.floor.style.transform = 'translateX(-50%)';
      this.leaves.forEach((lf) => { lf.el.style.transform = this.leafTransform(lf.i, lf.i < this.f); });
      if (instant) { void $.book.offsetWidth; [$.book, ...this.leaves.map((l) => l.el)].forEach((n) => n.classList.remove('instant')); }
      this.updateNav();
    }
    visible() {
      if (this.f === 0) return { cover: true };
      if (this.f >= this.n) return { backcover: true };
      return { left: this.leaves[this.f - 1].back, right: this.leaves[this.f].front };
    }
    updateNav() {
      const $ = this.$, L = this._labels, v = this.visible();
      $.prev.disabled = this.f <= 0;
      $.next.disabled = this.f >= this.n;
      let txt;
      if (v.cover) txt = L.cover.toUpperCase();
      else if (v.backcover) txt = L.back.toUpperCase();
      else {
        const nums = [v.left, v.right].map((f) => f && f.dataset.ch != null ? pad(+f.dataset.ch + 1) : null).filter(Boolean);
        txt = nums.length ? `${nums.join(' — ')} / ${pad(this._chapters.length)}` : (this.f === this.n - 1 ? L.end.toUpperCase() : L.contents);
      }
      $.cnt.textContent = txt;
      const chs = [v.left, v.right].filter((f) => f && f.dataset.ch != null).map((f) => this._chapters[+f.dataset.ch].title);
      $.stage.setAttribute('aria-label', chs.length ? `Разворот: ${chs.join(', ')}. Enter — открыть, стрелки — листать` : txt);
      this.dispatchEvent(new CustomEvent('pagechange', { detail: { spread: this.f, total: this.n }, bubbles: true, composed: true }));
    }

    /* ---------- листание ---------- */
    flipTo(target, stagger) {
      target = Math.max(0, Math.min(this.n, target));
      if (target === this.f) return;
      const dir = target > this.f ? 1 : -1;
      const steps = Math.abs(target - this.f);
      const gapMs = stagger || steps > 1 ? 130 : 0;
      for (let s = 0; s < steps; s++) {
        setTimeout(() => {
          const i = dir > 0 ? this.f : this.f - 1;
          this.f += dir;
          const lf = this.leaves[i];
          lf.el.classList.remove('turning'); void lf.el.offsetWidth; lf.el.classList.add('turning');
          clearTimeout(lf.t); lf.t = setTimeout(() => lf.el.classList.remove('turning'), EASE_MS);
          this.apply(false);
        }, s * gapMs);
      }
    }
    setSpread(f) { this.f = Math.max(0, Math.min(this.n, f)); this.apply(true); }

    /* ---------- ввод ---------- */
    bind() {
      const $ = this.$;
      $.prev.addEventListener('click', () => this.prev());
      $.next.addEventListener('click', () => this.next());
      $.stage.addEventListener('pointerdown', (e) => this.dragStart(e));
      $.stage.addEventListener('pointermove', (e) => this.dragMove(e));
      $.stage.addEventListener('pointerup', (e) => this.dragEnd(e, false));
      $.stage.addEventListener('pointercancel', (e) => this.dragEnd(e, true));
      $.stage.addEventListener('lostpointercapture', (e) => { if (this.drag && this.drag.id === e.pointerId) this.dragEnd(e, true); });
      $.stage.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
        else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const v = this.visible();
          if (v.cover) this.next(); else if (v.backcover) this.flipTo(0, true);
          else { const f = [v.right, v.left].find((x) => x && x.dataset.ch != null); if (f) this.openStory(+f.dataset.ch); else this.next(); }
        }
      });
      $.cl.addEventListener('click', () => this.closeStory());
      $.sv.addEventListener('scroll', () => this.onStoryScroll(), { passive: true });
    }
    /* ---------- перетаскивание страницы (мышь и палец) ---------- */
    dragStart(e) {
      if (this.openIdx >= 0 || (e.pointerType === 'mouse' && e.button !== 0)) return;
      this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dir: 0, p: 0, lx: e.clientX, lt: performance.now(), v: 0 };
      try { this.$.stage.setPointerCapture(e.pointerId); } catch (_) {}
    }
    dragMove(e) {
      const d = this.drag; if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      const now = performance.now();
      if (now > d.lt) { d.v = 0.7 * d.v + 0.3 * ((e.clientX - d.lx) / (now - d.lt)); }
      d.lx = e.clientX; d.lt = now;
      if (!d.dir) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
        const dir = dx < 0 ? 1 : -1;
        if ((dir > 0 && this.f >= this.n) || (dir < 0 && this.f <= 0)) { d.dir = 2; return; }
        d.dir = dir; d.from = this.f; d.i = dir > 0 ? this.f : this.f - 1;
        d.b0 = this.bookParams(this.f); d.b1 = this.bookParams(this.f + dir);
        const lf = this.leaves[d.i];
        lf.el.classList.add('instant'); this.$.book.classList.add('instant');
        lf.el.style.zIndex = '5';
        this.$.stage.style.cursor = 'grabbing';
      }
      if (d.dir === 2) return;
      // расстояние «полного» перелистывания — ширина страницы на экране
      const span = this.$.scene.getBoundingClientRect().width / 2 * 1.15;
      d.p = Math.max(0, Math.min(1, (d.dir > 0 ? -dx : dx) / span));
      this.paintDrag();
    }
    paintDrag() {
      const d = this.drag, lf = this.leaves[d.i];
      const p = d.dir > 0 ? d.p : 1 - d.p;            // доля поворота листа
      lf.el.style.transform = this.leafAt(d.i, p);
      const k = d.p, b = { tx: d.b0.tx + (d.b1.tx - d.b0.tx) * k, rx: d.b0.rx + (d.b1.rx - d.b0.rx) * k, ry: d.b0.ry + (d.b1.ry - d.b0.ry) * k };
      this.$.book.style.transform = this.bookTransform(b);
      const sh = (Math.sin(Math.PI * p) * 0.35).toFixed(3);
      lf.front.querySelector('.turn').style.opacity = sh; lf.back.querySelector('.turn').style.opacity = sh;
    }
    dragEnd(e, cancelled) {
      const d = this.drag; if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      try { this.$.stage.releasePointerCapture(e.pointerId); } catch (_) {}
      this.$.stage.style.cursor = '';
      if (!d.dir) { if (!cancelled) this.tap(e.clientX, e.clientY); return; }
      if (d.dir === 2) return;
      const lf = this.leaves[d.i];
      // довести или вернуть: больше трети пути или быстрый жест в ту же сторону
      const fling = (d.dir > 0 ? -d.v : d.v) > 0.45;
      const commit = !cancelled && (d.p > 0.33 || (fling && d.p > 0.04));
      const rest = commit ? 1 - d.p : d.p;
      const ms = Math.round(Math.max(220, Math.min(650, 650 * rest)));
      const tr = `transform ${ms}ms cubic-bezier(.22,.7,.3,1)`;
      lf.el.classList.remove('instant'); this.$.book.classList.remove('instant');
      lf.el.style.transition = tr; this.$.book.style.transition = tr;
      [lf.front, lf.back].forEach((f) => { const t = f.querySelector('.turn'); t.style.transition = `opacity ${ms}ms`; t.style.opacity = '0'; });
      if (commit) this.f = d.from + d.dir;
      this.apply(false);
      clearTimeout(lf.t);
      lf.t = setTimeout(() => {
        lf.el.style.transition = ''; this.$.book.style.transition = ''; lf.el.style.zIndex = '';
        [lf.front, lf.back].forEach((f) => { const t = f.querySelector('.turn'); t.style.transition = ''; t.style.opacity = ''; });
      }, ms + 30);
    }
    tap(x, y) {
      const v = this.visible();
      if (v.cover) { this.next(); return; }
      if (v.backcover) { this.flipTo(0, true); return; }
      const r = this.$.scene.getBoundingClientRect();
      const spine = r.left + r.width / 2;
      const face = x < spine ? v.left : v.right;
      if (face && face.dataset.ch != null) this.openStory(+face.dataset.ch);
      else if (x >= spine) this.next(); else this.prev();
    }

    /* ---------- история ---------- */
    fillStory(i) {
      const ch = this._chapters[i], L = this._labels, $ = this.$;
      $.story.style.setProperty('--acc', ch.accent || '#E6D3A3');
      $.hk.textContent = `${L.chapter} ${pad(i + 1)}`;
      $.hh.textContent = ch.title; $.hp.textContent = ch.kicker || '';
      $.sin.textContent = '';
      $.sin.append(el('div', 'sk', `${L.chapter} ${pad(i + 1)} · ${String(ch.title).toUpperCase()}`), el('h2', 'st', ch.title));
      if (ch.lead) $.sin.append(el('p', 'sl', ch.lead));
      if (ch.facts && ch.facts.length) {
        const g = el('div', 'facts');
        ch.facts.slice(0, 3).forEach((f) => { const d = el('div'); d.append(el('div', 'fv', String(f.value).replace(/ /g, '\u00A0')), el('div', 'fl', f.label)); g.append(d); });
        $.sin.append(g);
      }
      const sb = el('div', 'sb'); (ch.body || []).forEach((p) => sb.append(el('p', null, p))); $.sin.append(sb);
      const meta = el('div', 'meta');
      if (ch.place) { const m = el('span'); m.append(`${L.place}  `, el('b', null, ch.place)); meta.append(m); }
      if (ch.credit) { const m = el('span'); m.append(`${L.photo}  `, el('b', null, ch.credit)); meta.append(m); }
      $.sin.append(meta);
      const nav = el('div', 'snav');
      const mk = (j, cls, word) => {
        const b = el('button', 'sn ' + cls); b.type = 'button';
        if (j < 0 || j >= this._chapters.length) { b.hidden = true; return b; }
        b.append(el('span', null, (cls === 'r' ? `${word} →` : `← ${word}`).toUpperCase()), el('b', null, this._chapters[j].title));
        b.addEventListener('click', () => this.switchStory(j));
        return b;
      };
      nav.append(mk(i - 1, 'l', L.prevCh), mk(i + 1, 'r', L.nextCh));
      $.sin.append(nav);
      // картинки: миниатюра сразу (уже в кэше), полное разрешение — поверх, когда загрузится
      $.hThumb.src = sized(ch.image, 900);
      $.hFull.classList.remove('ok');
      $.hFull.onload = () => $.hFull.classList.add('ok');
      $.hFull.src = sized(ch.image, 2400);
    }
    faceOf(i) {
      for (const lf of this.leaves) for (const f of [lf.front, lf.back]) if (f.dataset.ch === String(i)) return f;
      return null;
    }
    openStory(i) {
      if (this.openIdx >= 0 || this.busy) return;
      const face = this.faceOf(i); if (!face) return;
      const $ = this.$;
      this.openIdx = i; this.busy = 1;
      this.fillStory(i);
      const r = face.getBoundingClientRect();
      $.sv.scrollTop = 0;
      Object.assign($.hero.style, { transition: 'none', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '4px' });
      $.hThumb.style.transform = $.hFull.style.transform = '';
      $.hero.style.filter = ''; $.htxt.style.opacity = '';
      $.story.classList.remove('closing', 'open');
      $.story.classList.add('on');
      face.style.visibility = 'hidden';
      this.lockScroll();
      void $.hero.offsetWidth;
      const ez = 'cubic-bezier(.75,0,.15,1)';
      $.hero.style.transition = `left .85s ${ez},top .85s ${ez},width .85s ${ez},height .85s ${ez},border-radius .85s ${ez}`;
      Object.assign($.hero.style, { left: '0px', top: '0px', width: '100vw', height: '100vh', borderRadius: '0px' });
      $.stage.classList.add('away');
      setTimeout(() => { $.story.classList.add('open'); $.cue.style.opacity = '1'; }, 520);
      setTimeout(() => { this.busy = 0; $.cl.focus({ preventScroll: true }); }, 1100);
      this.dispatchEvent(new CustomEvent('chapteropen', { detail: { chapter: this._chapters[i], index: i }, bubbles: true, composed: true }));
    }
    switchStory(j) {
      const $ = this.$;
      $.sin.classList.add('fade'); $.htxt.style.opacity = '0';
      $.hFull.classList.remove('ok');
      setTimeout(() => {
        const old = this.faceOf(this.openIdx); if (old) old.style.visibility = '';
        this.openIdx = j;
        this.setSpread(this.spreadOf(j));
        const nf = this.faceOf(j); if (nf) nf.style.visibility = 'hidden';
        this.fillStory(j);
        $.sv.scrollTo({ top: 0 });
        $.sin.classList.remove('fade'); $.htxt.style.opacity = '';
        this.dispatchEvent(new CustomEvent('chapteropen', { detail: { chapter: this._chapters[j], index: j }, bubbles: true, composed: true }));
      }, 260);
    }
    closeStory() {
      if (this.openIdx < 0 || this.closing) return;
      const $ = this.$, i = this.openIdx;
      this.closing = true;
      const face = this.faceOf(i);
      $.cue.style.opacity = '0';
      $.story.classList.add('closing');
      $.story.classList.remove('open');
      const hadScroll = $.sv.scrollTop > 2;
      if (hadScroll) $.sv.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        // куда возвращаться: положение страницы, когда книга вернётся на место
        $.stage.style.transition = 'none'; $.stage.classList.remove('away');
        const r = face ? face.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
        $.stage.classList.add('away'); void $.stage.offsetWidth; $.stage.style.transition = '';
        $.stage.classList.remove('away');
        const ez = 'cubic-bezier(.65,0,.25,1)';
        $.hero.style.transition = `left .8s ${ez},top .8s ${ez},width .8s ${ez},height .8s ${ez},border-radius .8s ${ez}`;
        $.hThumb.style.transform = $.hFull.style.transform = 'scale(1)';
        Object.assign($.hero.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '4px' });
        setTimeout(() => {
          if (face) face.style.visibility = '';
          $.story.classList.remove('on', 'closing');
          this.unlockScroll();
          this.openIdx = -1; this.closing = false;
          $.stage.focus({ preventScroll: true, focusVisible: false });
          this.dispatchEvent(new CustomEvent('chapterclose', { detail: { chapter: this._chapters[i], index: i }, bubbles: true, composed: true }));
        }, 820);
      }, hadScroll ? 420 : 260);
    }
    onStoryScroll() {
      const $ = this.$, vh = innerHeight;
      const p = Math.max(0, Math.min(1, $.sv.scrollTop / (vh * 0.62)));
      const tf = `scale(${(1 + 0.06 * p).toFixed(4)}) translateY(${(-p * 3).toFixed(2)}%)`;
      $.hThumb.style.transform = $.hFull.style.transform = tf;
      $.hero.style.filter = p > 0.001 ? `brightness(${(1 - 0.55 * p).toFixed(3)})` : '';
      $.htxt.style.opacity = this.closing ? '' : String(Math.max(0, 1 - p * 1.8));
      $.cue.style.opacity = p > 0.02 ? '0' : '1';
    }
    lockScroll() { this._ov = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; }
    unlockScroll() { document.documentElement.style.overflow = this._ov || ''; }
  }

  customElements.define('cr-booklet', CrBooklet);
})();
