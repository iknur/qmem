/* qmem — memorization of short surahs and duas. Vanilla JS, localStorage, PWA. */
(function () {
  "use strict";

  // ---------------------------------------------------------------- data ----
  const DATA = window.QMEM_DATA;
  const ITEMS = [...DATA.surahs, ...DATA.duas, ...DATA.occasions, ...DATA.sunna];
  const ITEM_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
  const AYAH_INDEX = new Map();
  ITEMS.forEach((item) => item.ayahs.forEach((a) => AYAH_INDEX.set(a.key, { ayah: a, item })));

  const TRANSLATIONS = [
    { id: "kuliev", name: "Кулиев", full: "Эльмир Кулиев" },
    { id: "osmanov", name: "Османов", full: "Магомед-Нури Османов" },
    { id: "porokhova", name: "Порохова", full: "Валерия Порохова" },
    { id: "abuadel", name: "Абу Адель", full: "Абу Адель" },
    { id: "krachkovsky", name: "Крачковский", full: "Игнатий Крачковский" },
  ];
  const TRANS_BY_ID = new Map(TRANSLATIONS.map((t) => [t.id, t]));

  const view = document.getElementById("view");
  const toastEl = document.getElementById("toast");
  const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

  // --------------------------------------------------------------- utils ----
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);

  function plural(n, one, few, many) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  }
  const ayahWord = (n) => `${n} ${plural(n, "аят", "аята", "аятов")}`;

  const dayKey = (ts) => {
    const d = new Date(ts);
    return (
      d.getFullYear() +
      "-" + String(d.getMonth() + 1).padStart(2, "0") +
      "-" + String(d.getDate()).padStart(2, "0")
    );
  };
  const todayKey = () => dayKey(Date.now());

  function dayLabel(key) {
    if (key === todayKey()) return "Сегодня";
    const y = new Date();
    y.setDate(y.getDate() - 1);
    if (key === dayKey(y.getTime())) return "Вчера";
    const [yy, mm, dd] = key.split("-").map(Number);
    return new Date(yy, mm - 1, dd).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  }

  const normRu = (s) => String(s).toLowerCase().replace(/ё/g, "е");
  const normAr = (s) =>
    String(s)
      .replace(/\u0670/g, "ا") // superscript alef counts as alef for search
      .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u08F0-\u08FF]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/\u0640/g, "");

  // --------------------------------------------------------------- icons ----
  const ICONS = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1"/><rect x="13.5" y="4" width="4.5" height="16" rx="1"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>',
    starBig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
    chevronDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    focus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
    train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V18h6v-1.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/></svg>',
  };

  // --------------------------------------------------------------- state ----
  const STORAGE_KEY = "qmem-state-v1";
  const DEFAULT_STATE = {
    favourites: [],
    memorized: {},
    goal: 3,
    settings: { arabic: true, words: true, translation: true, translationId: "kuliev" },
    lastItemId: "surah-1",
    lastTab: "surah",
    focus: { active: false, itemId: null, index: 0 },
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!raw || typeof raw !== "object") return clone(DEFAULT_STATE);
      const s = Object.assign(clone(DEFAULT_STATE), raw);
      s.favourites = Array.isArray(raw.favourites) ? raw.favourites.filter((k) => AYAH_INDEX.has(k)) : [];
      s.memorized = {};
      if (raw.memorized && typeof raw.memorized === "object") {
        for (const [k, ts] of Object.entries(raw.memorized)) {
          if (AYAH_INDEX.has(k) && Number(ts)) s.memorized[k] = Number(ts);
        }
      }
      s.settings = Object.assign(clone(DEFAULT_STATE.settings), raw.settings || {});
      if (!TRANS_BY_ID.has(s.settings.translationId)) s.settings.translationId = "kuliev";
      s.goal = Math.min(10, Math.max(1, Number(raw.goal) || 3));
      if (!ITEM_BY_ID.has(s.lastItemId)) s.lastItemId = "surah-1";
      if (!["surah", "dua", "occasion", "sunna"].includes(s.lastTab)) s.lastTab = "surah";
      s.focus = Object.assign({ active: false, itemId: null, index: 0 }, raw.focus || {});
      s.focus.index = Math.max(0, Number(s.focus.index) || 0);
      s.focus.active = !!s.focus.active;
      if (!s.focus.itemId || !ITEM_BY_ID.has(s.focus.itemId)) {
        s.focus.active = false;
        s.focus.itemId = null;
      }
      return s;
    } catch (e) {
      return clone(DEFAULT_STATE);
    }
  }

  let state = loadState();
  const transName = (id) => (TRANS_BY_ID.get(id) || TRANSLATIONS[0]).name;
  const ayahText = (ayah) => ayah.translations[state.settings.translationId] || ayah.ru;
  const transChipInner = (id) =>
    '<span class="trans-name">' + esc(transName(id)) + "</span>" + ICONS.chevronDown;
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* storage may be unavailable */
    }
  }

  function countsByDay() {
    const map = {};
    for (const ts of Object.values(state.memorized)) {
      const k = dayKey(ts);
      map[k] = (map[k] || 0) + 1;
    }
    return map;
  }

  function streakDays() {
    const counts = countsByDay();
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    if ((counts[dayKey(d.getTime())] || 0) < state.goal) d.setDate(d.getDate() - 1);
    let streak = 0;
    while ((counts[dayKey(d.getTime())] || 0) >= state.goal) {
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  // --------------------------------------------------------------- toast ----
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2300);
  }

  // -------------------------------------------------------------- router ----
  let pendingScrollKey = null;
  let searchQuery = "";

  function parseRoute() {
    const hash = location.hash.replace(/^#\/?/, "") || "home";
    const parts = hash.split("/");
    return { name: parts[0] || "home", param: parts[1] || "" };
  }

  function setActiveTab(name) {
    const tab = name === "read" || name === "home" ? "home" : name;
    $$(".tabbar a").forEach((a) => a.classList.toggle("active", a.dataset.tab === tab));
  }

  function render() {
    const r = parseRoute();
    if (focusCtx) focusCtx.close();
    if (trainCtx) trainCtx.close();
    setActiveTab(r.name);
    window.scrollTo(0, 0);
    if (r.name === "read" && ITEM_BY_ID.has(r.param)) renderReader(ITEM_BY_ID.get(r.param));
    else if (r.name === "favourites") renderFavourites();
    else if (r.name === "goals") renderGoals();
    else if (r.name === "history") renderHistory();
    else renderHome(r.name === "home" ? r.param : "");
  }

  // ---------------------------------------------------------------- home ----
  let homeTab = state.lastTab;
  let homeWheel = null;

  const TECHNIQUES = [
    {
      title: "3 × 3 × 3",
      text: "Прочитай аят вслух три раза, глядя в текст; три раза почти без подсказки; три раза по памяти. Короткие циклы лучше долгой зубрёжки.",
    },
    {
      title: "Сначала вспомни, потом проверь",
      text: "Активное припоминание: попытка воспроизвести по памяти укрепляет её сильнее, чем перечитывание. Ошибка не провал — исправление запоминается.",
    },
    {
      title: "Интервальные повторения",
      text: "Возвращайся к аяту через 10 минут, час, день, три дня и неделю. Заученное хранится в истории — повторяй оттуда.",
    },
    {
      title: "Понимай смысл",
      text: "Связывай арабские слова с переводом: включи пословный разбор и проговори смысл аята своими словами.",
    },
    {
      title: "Дели на куски",
      text: "Учи фразами по 2–4 слова, затем соединяй их в аят: так рабочая память не перегружается.",
    },
    {
      title: "Слушай и повторяй",
      text: "Включи «Слушать всё», повторяй вслед за чтецом и воспроизводи по памяти перед сном и утром.",
    },
    {
      title: "Применяй в намазе",
      text: "Самое естественное повторение — читать выученное в молитве и дуа.",
    },
  ];

  function renderHome(sub) {
    const mode = sub === "search" ? "search" : "memorize";
    view.innerHTML =
      '<div class="segmented" role="tablist" aria-label="Режим главной страницы">' +
      '<button role="tab" data-mode="memorize" class="' + (mode === "memorize" ? "active" : "") + '" aria-selected="' + (mode === "memorize") + '">Заучивание</button>' +
      '<button role="tab" data-mode="search" class="' + (mode === "search" ? "active" : "") + '" aria-selected="' + (mode === "search") + '">Поиск</button>' +
      "</div>" +
      '<div id="home-body"></div>';
    $$(".segmented button").forEach((b) =>
      b.addEventListener("click", () => {
        const nextMode = b.dataset.mode;
        const hash = nextMode === "search" ? "#/home/search" : "#/home";
        // Render synchronously inside the tap gesture so Android can open the
        // keyboard for the search field; a hashchange re-render would steal focus.
        if (location.hash !== hash) {
          try {
            history.replaceState(null, "", hash);
          } catch (e) {
            location.hash = hash;
          }
        }
        renderHome(nextMode);
        if (nextMode === "search") {
          const input = $("#search-input");
          if (input) input.focus();
        }
      })
    );
    if (mode === "search") renderSearch();
    else renderMemorize();
  }

  function renderMemorize() {
    const body = $("#home-body");
    const list =
      homeTab === "dua"
        ? DATA.duas
        : homeTab === "occasion"
          ? DATA.occasions
          : homeTab === "sunna"
            ? DATA.sunna
            : DATA.surahs;
    const currentId = list.some((i) => i.id === state.lastItemId) ? state.lastItemId : list[0].id;

    body.innerHTML =
      '<div class="picker-tabs" role="tablist" aria-label="Что учить">' +
      '<button role="tab" data-ptab="surah" class="' + (homeTab === "surah" ? "active" : "") + '">Суры</button>' +
      '<button role="tab" data-ptab="dua" class="' + (homeTab === "dua" ? "active" : "") + '">Дуа Корана</button>' +
      '<button role="tab" data-ptab="occasion" class="' + (homeTab === "occasion" ? "active" : "") + '">По случаю</button>' +
      '<button role="tab" data-ptab="sunna" class="' + (homeTab === "sunna" ? "active" : "") + '">Из Сунны</button>' +
      "</div>" +
      '<div id="home-wheel"></div>' +
      '<div class="preview-card" id="preview"></div>' +
      '<details class="techniques">' +
      '<summary><span>Как запоминать</span><span class="techniques-hint">7 приёмов</span></summary>' +
      '<div class="techniques-list">' +
      TECHNIQUES.map(
        (t, i) =>
          '<div class="technique"><span class="technique-n">' + (i + 1) + "</span><div><strong>" + t.title + "</strong><p>" + t.text + "</p></div></div>"
      ).join("") +
      "</div></details>";

    $$("[data-ptab]").forEach((b) =>
      b.addEventListener("click", () => {
        homeTab = b.dataset.ptab;
        state.lastTab = homeTab;
        const nextList =
          homeTab === "dua"
            ? DATA.duas
            : homeTab === "occasion"
              ? DATA.occasions
              : homeTab === "sunna"
                ? DATA.sunna
                : DATA.surahs;
        if (!nextList.some((i) => i.id === state.lastItemId)) state.lastItemId = nextList[0].id;
        saveState();
        renderMemorize();
      })
    );

    homeWheel = new window.WheelPicker(
      $("#home-wheel"),
      list.map((i) => ({
        value: i.id,
        label: i.name,
        sub:
          i.kind === "surah"
            ? i.subtitle + " · " + ayahWord(i.ayahs.length)
            : i.kind === "occasion"
              ? i.ayahs.map((a) => a.key).join(" · ")
              : i.subtitle,
      })),
      {
        value: currentId,
        itemHeight: 56,
        visibleItems: 5,
        ariaLabel: homeTab === "dua" ? "Выбор дуа" : homeTab === "occasion" ? "Выбор дуа по случаю" : homeTab === "sunna" ? "Выбор из Сунны" : "Выбор суры",
        onChange: (id) => {
          state.lastItemId = id;
          state.lastTab = homeTab;
          saveState();
          updatePreview(id);
        },
      }
    );
    updatePreview(currentId);
  }

  function updatePreview(id) {
    const item = ITEM_BY_ID.get(id);
    const preview = $("#preview");
    if (!item || !preview) return;
    const extra =
      item.kind === "surah"
        ? " · " + ayahWord(item.ayahs.length)
        : item.kind === "occasion"
          ? " · " + item.ayahs.map((a) => a.key).join(" · ")
          : item.kind === "sunna" && item.hadith
            ? " · " + item.hadith[0].label
            : "";
    preview.innerHTML =
      '<div class="preview-head">' +
      '<div><div class="preview-title">' + esc(item.name) + "</div>" +
      '<div class="preview-sub">' + esc(item.subtitle) + extra + "</div></div>" +
      '<div class="preview-arabic arabic" dir="rtl">' + esc(item.arName) + "</div>" +
      "</div>" +
      '<p class="preview-why">' + esc(item.why) + "</p>" +
      '<button class="btn primary" id="open-item">Открыть и учить ' + ICONS.arrow + "</button>";
    $("#open-item").addEventListener("click", () => {
      location.hash = "#/read/" + item.id;
    });
  }

  function renderSearch() {
    const body = $("#home-body");
    body.innerHTML =
      '<form class="search-box" id="search-form" role="search" novalidate>' +
      '<label class="search-icon" for="search-input" aria-hidden="true">' + ICONS.search + "</label>" +
      '<input id="search-input" type="search" name="q" enterkeyhint="search" placeholder="Слово, аят или перевод…" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(searchQuery) + '">' +
      '<button class="icon-btn" type="button" id="clear-search" aria-label="Очистить" ' + (searchQuery ? "" : "hidden") + ">" + ICONS.close + "</button>" +
      '<button class="search-submit" type="submit">Найти</button>' +
      "</form>" +
      '<div id="search-results" class="search-results"></div>';

    const form = $("#search-form");
    const input = $("#search-input");
    // Tapping anywhere in the search field focuses the input (helps on mobile).
    const focusInput = (e) => {
      if (e.target.closest("button")) return;
      if (document.activeElement !== input) input.focus();
    };
    form.addEventListener("click", focusInput);
    form.addEventListener("touchend", focusInput, { passive: true });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      searchQuery = input.value;
      $("#clear-search").hidden = !searchQuery;
      renderSearchResults();
    });
    input.addEventListener("input", () => {
      searchQuery = input.value;
      $("#clear-search").hidden = !searchQuery;
      renderSearchResults();
    });
    input.addEventListener("compositionend", () => {
      searchQuery = input.value;
      renderSearchResults();
    });
    $("#clear-search").addEventListener("click", () => {
      searchQuery = "";
      input.value = "";
      $("#clear-search").hidden = true;
      input.focus();
      renderSearchResults();
    });
    $("#search-results").addEventListener("click", (e) => {
      const el = e.target.closest("[data-open]");
      if (!el) return;
      pendingScrollKey = el.dataset.ayah || null;
      location.hash = "#/read/" + el.dataset.open;
    });
    renderSearchResults();
  }

  function renderSearchResults() {
    const box = $("#search-results");
    if (!box) return;
    const q = searchQuery.trim();
    if (!q) {
      box.innerHTML =
        '<div class="empty"><div class="empty-icon">' + ICONS.search + "</div>" +
        "<h3>Ищите по всему содержимому</h3>" +
        "<p>Введите русское или арабское слово, перевод, название суры или имя пророка.</p>" +
        '<div class="quick-chips">' +
        ["Аль-Ихляс", "Юнус", "терпение", "рассвет"].map((s) => '<button class="chip" data-quick="' + esc(s) + '">' + esc(s) + "</button>").join("") +
        "</div></div>";
      $$("[data-quick]", box).forEach((b) =>
        b.addEventListener("click", () => {
          searchQuery = b.dataset.quick;
          $("#search-input").value = searchQuery;
          $("#clear-search").hidden = false;
          renderSearchResults();
        })
      );
      return;
    }

    const qRu = normRu(q);
    const qAr = normAr(q);
    const itemHits = [];
    const ayahHits = [];
    const seenItems = new Set();

    for (const item of ITEMS) {
      const itemText = normRu(item.name + " " + item.subtitle + " " + item.why);
      const itemAr = normAr(item.arName);
      if (itemText.includes(qRu) || (qAr && itemAr.includes(qAr))) {
        itemHits.push(item);
        seenItems.add(item.id);
      }
      for (const a of item.ayahs) {
        const arHit = qAr && normAr(a.ar).includes(qAr);
        const ruHit = Object.values(a.translations).some((t) => normRu(t).includes(qRu));
        const wordHit = a.words.some((w) => normRu(w.ru).includes(qRu));
        if (arHit || ruHit || wordHit) ayahHits.push({ item, ayah: a });
      }
    }

    if (!itemHits.length && !ayahHits.length) {
      box.innerHTML =
        '<div class="empty"><div class="empty-icon">' + ICONS.search + "</div>" +
        "<h3>Ничего не найдено</h3><p>Попробуйте другое слово или арабский корень без огласовок.</p></div>";
      return;
    }

    let html = "";
    if (itemHits.length) {
      html += '<h2 class="results-title">Суры и дуа</h2><div class="results-list">';
      html += itemHits
        .slice(0, 12)
        .map(
          (item) =>
            '<button class="result-item" data-open="' + item.id + '">' +
            '<span class="result-icon">' + (item.kind === "surah" ? ICONS.book : ICONS.star) + "</span>" +
            '<span class="result-body"><span class="result-title">' + esc(item.name) + "</span>" +
            '<span class="result-sub">' + esc(item.subtitle) + " · " + (item.kind === "surah" ? "сура" : "дуа") + "</span></span>" +
            '<span class="result-arrow">' + ICONS.arrow + "</span></button>"
        )
        .join("");
      html += "</div>";
    }
    if (ayahHits.length) {
      html += '<h2 class="results-title">Аяты <span class="muted">' + ayahHits.length + "</span></h2><div class=\"results-list\">";
      html += ayahHits
        .slice(0, 40)
        .map(
          (h) =>
            '<button class="result-ayah" data-open="' + h.item.id + '" data-ayah="' + h.ayah.key + '">' +
            '<span class="result-head"><span>' + esc(h.item.name) + '</span><span class="muted">' + h.ayah.key + "</span></span>" +
            '<span class="result-ar arabic" dir="rtl">' + esc(h.ayah.ar) + "</span>" +
            '<span class="result-ru">' + esc(h.ayah.ru) + "</span></button>"
        )
        .join("");
      html += "</div>";
    }
    box.innerHTML = html;
  }

  // -------------------------------------------------------------- reader ----
  function toggleChip(key, label, on) {
    return (
      '<button class="chip toggle" data-toggle="' + key + '" aria-pressed="' + on + '">' +
      '<span class="dot"></span>' + label + "</button>"
    );
  }

  function ayahCardHTML(item, ayah, index) {
    const fav = state.favourites.includes(ayah.key);
    const mem = !!state.memorized[ayah.key];
    return (
      '<article class="ayah-card' + (mem ? " is-memorized" : "") + '" data-key="' + ayah.key + '" id="ayah-' + ayah.key.replace(":", "-") + '">' +
      '<div class="ayah-top">' +
      '<span class="ayah-num">' + (item.kind === "surah" ? index + 1 : ayah.key) + "</span>" +
      '<div class="ayah-actions">' +
      '<button class="icon-btn play" data-action="play" aria-label="Слушать аят"><span class="icon-play">' + ICONS.play + '</span><span class="icon-pause">' + ICONS.pause + "</span></button>" +
      '<button class="icon-btn fav' + (fav ? " active" : "") + '" data-action="fav" aria-label="В избранное" aria-pressed="' + fav + '">' + ICONS.star + "</button>" +
      '<button class="icon-btn mem' + (mem ? " active" : "") + '" data-action="mem" aria-label="Отметить заученным" aria-pressed="' + mem + '">' + ICONS.check + "</button>" +
      "</div></div>" +
      '<div class="ayah-arabic arabic" dir="rtl">' + (ayah.arHtml || esc(ayah.ar)) + "</div>" +
      '<div class="ayah-words">' +
      ayah.words.map((w) => '<span class="word' + (w.focus ? " focus" : "") + '"><span class="word-ar arabic">' + esc(w.ar) + '</span><span class="word-ru">' + esc(w.ru) + "</span></span>").join("") +
      "</div>" +
      '<div class="ayah-ru">' + esc(ayahText(ayah)) + "</div>" +
      "</article>"
    );
  }

  function renderReader(item) {
    const s = state.settings;
    view.innerHTML =
      '<div class="reader">' +
      '<div class="reader-head">' +
      '<button class="icon-btn back" data-action="back" aria-label="Назад">' + ICONS.back + "</button>" +
      '<div class="reader-title"><h1>' + esc(item.name) + "</h1><p>" + esc(item.subtitle) + (item.kind === "surah" ? " · " + ayahWord(item.ayahs.length) : item.kind === "occasion" ? " · " + item.ayahs.map((a) => a.key).join(" · ") : "") + "</p></div>" +
      '<span class="reader-ar arabic" dir="rtl">' + esc(item.arName) + "</span>" +
      "</div>" +
      '<div class="why-card"><span class="eyebrow">' + (item.kind === "surah" ? "Почему важна" : item.kind === "occasion" ? "Когда читать" : item.kind === "sunna" ? "Почему важно" : "Контекст") + "</span><p>" + esc(item.why) + "</p>" +
      (item.hadith || [])
        .map((h) => '<a class="hadith-link" href="' + esc(h.url) + '" target="_blank" rel="noopener">' + esc(h.label) + " на Sunnah.com " + ICONS.arrow + "</a>")
        .join("") +
      "</div>" +
      ((item.kind === "surah" && item.number !== 1) || item.basmala ? '<div class="basmala arabic" dir="rtl">' + BASMALA + "</div>" : "") +
      '<div class="reader-controls">' +
      '<div class="toggle-row">' +
      toggleChip("arabic", "Арабский", s.arabic) +
      toggleChip("words", "Разбор", s.words) +
      toggleChip("translation", "Перевод", s.translation) +
      '<button class="chip trans-chip" data-action="translation" aria-label="Выбрать перевод смысла">' + transChipInner(s.translationId) + "</button>" +
      "</div>" +
      '<div class="listen-row">' +
      '<button class="btn ghost listen-all" data-action="listen-all">' + ICONS.play + "<span>Слушать всё</span></button>" +
      '<button class="btn ghost mode-btn" data-action="focus">' + ICONS.focus + "<span>Фокус</span></button>" +
      '<button class="btn ghost mode-btn" data-action="train">' + ICONS.train + "<span>Тренировка</span></button>" +
      "</div>" +
      "</div>" +
      '<div class="mem-progress" id="mem-progress"></div>' +
      '<div class="ayah-list' + (s.arabic ? "" : " hide-arabic") + (s.words ? "" : " hide-words") + (s.translation ? "" : " hide-translation") + '" id="ayah-list">' +
      item.ayahs.map((a, i) => ayahCardHTML(item, a, i)).join("") +
      "</div>" +
      '<footer class="credit">' +
      "<p>Текст Корана: alquran.cloud · переводы смысла: Э. Кулиев, М.-Н. Османов, В. Порохова, Абу Адель, И. Крачковский</p>" +
      "<p>Аудио: Мишари Рашид аль-Афаси · шрифт Amiri Quran (OFL)</p>" +
      "<p>Пословный разбор носит учебный характер.</p>" +
      "</footer></div>";

    updateReaderProgress(item);

    const list = $("#ayah-list");
    $('[data-action="back"]').addEventListener("click", () => {
      if (history.length > 1) history.back();
      else location.hash = "#/home";
    });

    $$("[data-toggle]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const key = btn.dataset.toggle;
        state.settings[key] = !state.settings[key];
        saveState();
        btn.setAttribute("aria-pressed", String(state.settings[key]));
        list.classList.toggle("hide-" + key, !state.settings[key]);
        $$(key === "arabic" ? ".ayah-arabic" : key === "words" ? ".ayah-words" : ".ayah-ru", list).forEach((el) => el.classList.remove("revealed"));
      })
    );

    list.addEventListener("click", (e) => {
      const hiddenBlock = e.target.closest(".ayah-arabic, .ayah-words, .ayah-ru");
      if (hiddenBlock && !hiddenBlock.classList.contains("revealed")) {
        const parent = list;
        const hidden =
          (parent.classList.contains("hide-arabic") && hiddenBlock.classList.contains("ayah-arabic")) ||
          (parent.classList.contains("hide-words") && hiddenBlock.classList.contains("ayah-words")) ||
          (parent.classList.contains("hide-translation") && hiddenBlock.classList.contains("ayah-ru"));
        if (hidden) {
          hiddenBlock.classList.add("revealed");
          return;
        }
      }
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const card = btn.closest(".ayah-card");
      const key = card.dataset.key;
      if (btn.dataset.action === "play") playAyah(key);
      else if (btn.dataset.action === "fav") toggleFavourite(key, card);
      else if (btn.dataset.action === "mem") toggleMemorized(key, card, item);
    });

    $('[data-action="listen-all"]').addEventListener("click", () => playAll(item));
    $('[data-action="translation"]').addEventListener("click", openTranslationSheet);
    $('[data-action="focus"]').addEventListener("click", () => openFocusMode(item, currentAyahIndex()));
    $('[data-action="train"]').addEventListener("click", () => openTrainMode(item, currentAyahIndex()));

    if (pendingScrollKey) {
      const target = document.getElementById("ayah-" + pendingScrollKey.replace(":", "-"));
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
        target.classList.add("flash");
        setTimeout(() => target.classList.remove("flash"), 1800);
      }
      pendingScrollKey = null;
    }

    if (state.focus.active) {
      openFocusMode(item, state.focus.itemId === item.id ? state.focus.index : 0);
    }
  }

  function updateReaderProgress(item) {
    const box = $("#mem-progress");
    if (!box) return;
    const done = item.ayahs.filter((a) => state.memorized[a.key]).length;
    const total = item.ayahs.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    box.innerHTML =
      '<div class="mem-progress-top"><span>Заучено</span><b>' + done + " из " + total + "</b></div>" +
      '<div class="bar"><span style="width:' + pct + '%"></span></div>';
  }

  function applyTranslation(id) {
    state.settings.translationId = id;
    saveState();
    $$(".ayah-card").forEach((card) => {
      const entry = AYAH_INDEX.get(card.dataset.key);
      if (!entry) return;
      const el = card.querySelector(".ayah-ru");
      if (el) el.textContent = ayahText(entry.ayah);
    });
    const nameEl = $(".trans-chip .trans-name");
    if (nameEl) nameEl.textContent = transName(id);
  }

  function openTranslationSheet() {
    if ($(".sheet-backdrop")) return;
    const sheetRoot = document.createElement("div");
    sheetRoot.className = "sheet-backdrop";
    sheetRoot.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="Выбор перевода смысла">' +
      '<div class="sheet-head"><div><span class="eyebrow">Перевод смысла</span><strong>Выберите перевод</strong></div>' +
      '<button class="icon-btn" data-close="1" aria-label="Закрыть">' + ICONS.close + "</button></div>" +
      '<div id="translation-wheel"></div>' +
      '<button class="btn primary" data-close="1">Готово</button>' +
      "</div>";
    document.body.appendChild(sheetRoot);
    document.body.classList.add("sheet-open");
    new window.WheelPicker(
      $("#translation-wheel"),
      TRANSLATIONS.map((t) => ({ value: t.id, label: t.name, sub: t.full })),
      {
        value: state.settings.translationId,
        itemHeight: 52,
        visibleItems: 5,
        ariaLabel: "Перевод смысла",
        onChange: applyTranslation,
      }
    );
    requestAnimationFrame(() => sheetRoot.classList.add("open"));
    setTimeout(() => $("#translation-wheel .wheel-scroll")?.focus(), 260);

    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    const close = () => {
      sheetRoot.classList.remove("open");
      document.body.classList.remove("sheet-open");
      window.removeEventListener("keydown", onKey);
      setTimeout(() => sheetRoot.remove(), 220);
    };
    window.addEventListener("keydown", onKey);
    sheetRoot.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]") || e.target === sheetRoot) close();
    });
  }

  function toggleFavourite(key, card) {
    const i = state.favourites.indexOf(key);
    if (i >= 0) state.favourites.splice(i, 1);
    else state.favourites.unshift(key);
    saveState();
    const btn = card.querySelector('[data-action="fav"]');
    const on = state.favourites.includes(key);
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
    showToast(on ? "Аят в избранном" : "Убрано из избранного");
  }

  function toggleMemorized(key, card, item) {
    if (state.memorized[key]) {
      delete state.memorized[key];
      showToast("Отметка снята");
    } else {
      state.memorized[key] = Date.now();
      showToast("Заучено! " + ayahWord(Object.keys(state.memorized).length) + " в истории");
    }
    saveState();
    const on = !!state.memorized[key];
    card.classList.toggle("is-memorized", on);
    const btn = card.querySelector('[data-action="mem"]');
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
    updateReaderProgress(item);
  }

  // --------------------------------------------------------------- audio ----
  const audio = new Audio();
  audio.preload = "none";
  let playingKey = null;
  let queue = [];
  let queuePos = -1;
  let queueActive = false;

  const audioUrl = (ayah) => "https://cdn.islamic.network/quran/audio/128/ar.alafasy/" + ayah.audioNumber + ".mp3";

  function updateAudioUI() {
    $$(".ayah-card").forEach((card) => card.classList.toggle("playing", card.dataset.key === playingKey));
    const btn = $(".listen-all");
    if (btn) btn.classList.toggle("active", queueActive);
  }

  function startTrack(key) {
    const entry = AYAH_INDEX.get(key);
    if (!entry) return;
    playingKey = key;
    audio.src = audioUrl(entry.ayah);
    audio
      .play()
      .then(updateAudioUI)
      .catch(() => {
        showToast("Не удалось включить аудио. Проверьте интернет.");
        stopAudio();
      });
    updateAudioUI();
  }

  function playAyah(key) {
    if (playingKey === key) {
      if (audio.paused) {
        audio.play();
        updateAudioUI();
      } else {
        stopAudio();
      }
      return;
    }
    queueActive = false;
    queue = [];
    queuePos = -1;
    startTrack(key);
  }

  function playAll(item) {
    if (queueActive) {
      stopAudio();
      return;
    }
    queue = item.ayahs.map((a) => a.key);
    queuePos = 0;
    queueActive = true;
    startTrack(queue[0]);
  }

  function stopAudio() {
    audio.pause();
    playingKey = null;
    queue = [];
    queuePos = -1;
    queueActive = false;
    updateAudioUI();
  }

  audio.addEventListener("ended", () => {
    if (queueActive && queuePos + 1 < queue.length) {
      queuePos++;
      startTrack(queue[queuePos]);
    } else {
      stopAudio();
    }
  });
  audio.addEventListener("error", () => {
    if (audio.src) showToast("Аудио недоступно. Проверьте интернет.");
  });

  // ------------------------------------------------------- focus / train ----
  let focusCtx = null;
  let trainCtx = null;

  const TRAIN_STEPS = [
    { title: "Слушай", hint: "Включи аят и следи за арабским текстом. Постарайся услышать уже знакомые слова." },
    { title: "Повтори вслух", hint: "Метод 3×3×3: три раза глядя в текст, три раза без подсказки, три раза по памяти." },
    { title: "Вспомни", hint: "Активное припоминание укрепляет память сильнее перечитывания. Сначала попробуй вспомнить, потом открой." },
    { title: "Проверь себя", hint: "Честно оцени: если слова выпали, повтори аят ещё раз, прежде чем идти дальше." },
  ];

  const clampIndex = (item, i) => Math.max(0, Math.min(item.ayahs.length - 1, i || 0));

  function currentAyahIndex() {
    const cards = $$(".ayah-card");
    if (!cards.length) return 0;
    const mid = window.innerHeight / 2;
    let best = 0;
    let bestDist = Infinity;
    cards.forEach((card, i) => {
      const r = card.getBoundingClientRect();
      const dist = Math.abs(r.top + r.height / 2 - mid);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    return best;
  }

  function markMemorized(key, item) {
    if (state.memorized[key]) return;
    const card = document.querySelector('.ayah-card[data-key="' + key + '"]');
    if (card) toggleMemorized(key, card, item);
    else {
      state.memorized[key] = Date.now();
      saveState();
      showToast("Заучено!");
    }
  }

  // Focus mode: Arabic only, swipe between ayahs, double tap to leave.
  function openFocusMode(item, startIndex) {
    if (focusCtx) return;
    const index = clampIndex(item, startIndex);
    state.focus = { active: true, itemId: item.id, index };
    saveState();

    const el = document.createElement("div");
    el.className = "mode-overlay focus-overlay";
    el.innerHTML =
      '<div class="focus-top"><span class="focus-counter"></span><span class="focus-name">' + esc(item.name) + "</span></div>" +
      '<div class="focus-body"><div class="focus-ayah arabic" dir="rtl"></div></div>' +
      '<div class="focus-hint"><span>Тап — следующий аят (после последнего — начало)</span><span>Двойной тап — выйти</span></div>';
    document.body.appendChild(el);
    document.body.classList.add("sheet-open");

    const ctx = { el, item, index, lastTap: 0, start: null, moved: false };
    focusCtx = ctx;

    const renderAyah = (direction) => {
      const ayah = item.ayahs[ctx.index];
      const box = el.querySelector(".focus-ayah");
      box.innerHTML = ayah.arHtml || esc(ayah.ar);
      const n = ayah.words.length;
      const base = n > 30 ? 24 : n > 20 ? 28 : n > 12 ? 32 : 40;
      box.style.fontSize = "min(" + base + "px, 9vw)";
      el.querySelector(".focus-counter").textContent = ctx.index + 1 + " / " + item.ayahs.length;
      if (direction) {
        box.classList.remove("in-next", "in-prev");
        void box.offsetWidth;
        box.classList.add(direction > 0 ? "in-next" : "in-prev");
      }
    };

    const navigate = (delta) => {
      const total = item.ayahs.length;
      const next = (ctx.index + delta + total) % total; // wraps after the last ayah
      ctx.index = next;
      state.focus.index = next;
      saveState();
      renderAyah(delta);
    };

    ctx.close = () => {
      window.removeEventListener("keydown", ctx.onKey);
      el.remove();
      focusCtx = null;
      document.body.classList.remove("sheet-open");
      state.focus.active = false;
      saveState();
    };
    ctx.onKey = (e) => {
      if (e.key === "Escape") ctx.close();
      else if (e.key === "ArrowLeft") navigate(1);
      else if (e.key === "ArrowRight") navigate(-1);
    };
    window.addEventListener("keydown", ctx.onKey);

    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      ctx.start = { x: e.clientX, y: e.clientY, t: Date.now() };
      ctx.moved = false;
    });
    el.addEventListener("pointermove", (e) => {
      if (!ctx.start) return;
      if (Math.abs(e.clientX - ctx.start.x) > 10 || Math.abs(e.clientY - ctx.start.y) > 10) ctx.moved = true;
    });
    el.addEventListener("pointerup", (e) => {
      if (!ctx.start) return;
      const dx = e.clientX - ctx.start.x;
      const dy = e.clientY - ctx.start.y;
      const dt = Date.now() - ctx.start.t;
      ctx.start = null;
      // Only a real tap counts: ignore drags and scrolling of long ayahs.
      if (ctx.moved || Math.abs(dx) > 12 || Math.abs(dy) > 12 || dt > 450) return;
      const now = Date.now();
      if (now - ctx.lastTap < 340) {
        if (ctx.prevIndex != null) {
          ctx.index = ctx.prevIndex;
          state.focus.index = ctx.index;
          saveState();
        }
        ctx.close();
        return;
      }
      ctx.lastTap = now;
      ctx.prevIndex = ctx.index;
      navigate(1);
    });

    renderAyah(0);
  }

  // Auto-training mode: a guided sequence of memorization techniques.
  function openTrainMode(item, startIndex) {
    if (trainCtx) return;
    const el = document.createElement("div");
    el.className = "mode-overlay train-overlay";
    el.innerHTML = '<div class="train-shell"></div>';
    document.body.appendChild(el);
    document.body.classList.add("sheet-open");

    const ctx = { el, item, index: clampIndex(item, startIndex), step: 0, repeats: 0, revealed: false, finished: false };
    trainCtx = ctx;

    ctx.close = () => {
      window.removeEventListener("keydown", ctx.onKey);
      stopAudio();
      el.remove();
      trainCtx = null;
      document.body.classList.remove("sheet-open");
    };
    ctx.onKey = (e) => {
      if (e.key === "Escape") ctx.close();
    };
    window.addEventListener("keydown", ctx.onKey);

    el.addEventListener("click", (e) => {
      if (ctx.step === 2 && !ctx.revealed && e.target.closest(".train-ar")) {
        ctx.revealed = true;
        renderTrain(ctx);
        return;
      }
      const btn = e.target.closest("[data-tbtn]");
      if (!btn) return;
      const action = btn.dataset.tbtn;
      if (action === "close" || action === "finish") ctx.close();
      else if (action === "listen") startTrack(item.ayahs[ctx.index].key);
      else if (action === "read") {
        ctx.repeats++;
        if (ctx.repeats >= 3) {
          ctx.step = 2;
          ctx.repeats = 0;
          ctx.revealed = false;
        }
        renderTrain(ctx);
      } else if (action === "reveal") {
        ctx.revealed = true;
        renderTrain(ctx);
      } else if (action === "again") {
        ctx.step = 0;
        ctx.repeats = 0;
        ctx.revealed = false;
        renderTrain(ctx);
      } else if (action === "next" && ctx.step < 3) {
        ctx.step++;
        if (ctx.step === 2) ctx.revealed = false;
        renderTrain(ctx);
      } else if (action === "done") {
        markMemorized(item.ayahs[ctx.index].key, item);
        if (ctx.index < item.ayahs.length - 1) {
          ctx.index++;
          ctx.step = 0;
          ctx.repeats = 0;
          ctx.revealed = false;
          renderTrain(ctx);
          startTrack(item.ayahs[ctx.index].key);
        } else {
          ctx.finished = true;
          renderTrain(ctx);
        }
      }
    });

    renderTrain(ctx);
    startTrack(item.ayahs[ctx.index].key);
  }

  function renderTrain(ctx) {
    const shell = ctx.el.querySelector(".train-shell");
    const total = ctx.item.ayahs.length;
    const head =
      '<div class="mode-top"><span class="mode-title">Тренировка</span><span class="mode-sub">' + esc(ctx.item.name) + "</span>" +
      '<button class="icon-btn" data-tbtn="close" aria-label="Закрыть">' + ICONS.close + "</button></div>";

    if (ctx.finished) {
      shell.innerHTML =
        head +
        '<div class="train-done"><div class="empty-icon">' + ICONS.check + "</div>" +
        "<h2>Тренировка завершена</h2>" +
        "<p>Пройдено " + ayahWord(total) + ". Заученное добавлено в историю и в цель дня.</p>" +
        '<button class="btn primary" data-tbtn="finish">Закрыть</button></div>';
      return;
    }

    const ayah = ctx.item.ayahs[ctx.index];
    const step = TRAIN_STEPS[ctx.step];
    const progress = Math.round(((ctx.index + ctx.step / 4) / total) * 100);
    let actions = "";
    if (ctx.step === 0) {
      actions = '<button class="btn ghost" data-tbtn="listen">Слушать</button><button class="btn primary" data-tbtn="next">Дальше</button>';
    } else if (ctx.step === 1) {
      actions = '<button class="btn ghost" data-tbtn="read">Прочитал вслух (' + ctx.repeats + "/3)</button><button class=\"btn ghost\" data-tbtn=\"next\">Дальше</button>";
    } else if (ctx.step === 2) {
      actions = ctx.revealed
        ? '<button class="btn primary" data-tbtn="next">Дальше</button>'
        : '<button class="btn primary" data-tbtn="reveal">Показать</button>';
    } else {
      actions = '<button class="btn ghost" data-tbtn="again">Ещё раз</button><button class="btn primary" data-tbtn="done">Заучено</button>';
    }

    shell.innerHTML =
      head +
      '<div class="bar train-bar"><span style="width:' + progress + '%"></span></div>' +
      '<div class="train-card">' +
      '<div class="train-head"><span class="eyebrow">Шаг ' + (ctx.step + 1) + " из 4 · " + step.title + '</span><span class="train-counter">Аят ' + (ctx.index + 1) + " из " + total + "</span></div>" +
      '<div class="train-ar arabic' + (ctx.step === 2 && !ctx.revealed ? " blurred" : "") + '" dir="rtl">' + (ayah.arHtml || esc(ayah.ar)) + "</div>" +
      (ctx.step === 3 ? '<div class="train-ru">' + esc(ayahText(ayah)) + "</div>" : "") +
      '<p class="train-hint">' + step.hint + "</p>" +
      '<div class="train-actions">' + actions + "</div>" +
      "</div>" +
      '<div class="train-foot">' + ayah.key + " · отметки сохраняются в истории</div>";
  }

  // ---------------------------------------------------------- favourites ----
  function pageHead(title, sub) {
    return '<div class="page-head"><h1 class="page-title">' + title + "</h1>" + (sub ? '<p class="page-sub">' + sub + "</p>" : "") + "</div>";
  }

  function emptyState(icon, title, text) {
    return '<div class="empty"><div class="empty-icon">' + icon + "</div><h3>" + title + "</h3><p>" + text + "</p></div>";
  }

  function renderFavourites() {
    const keys = state.favourites;
    let html = pageHead("Избранное", keys.length ? keys.length + " " + plural(keys.length, "аят", "аята", "аятов") : "");
    if (!keys.length) {
      html += emptyState(ICONS.starBig, "Пока пусто", "Нажимайте звёздочку у аята, чтобы вернуться к нему позже.");
    } else {
      html += '<div class="row-list">';
      html += keys
        .map((key) => {
          const entry = AYAH_INDEX.get(key);
          if (!entry) return "";
          return (
            '<article class="row-card">' +
            '<div class="row-head"><span class="row-title">' + esc(entry.item.name) + '</span><span class="muted">' + key + "</span></div>" +
            '<div class="row-ar arabic" dir="rtl">' + esc(entry.ayah.ar) + "</div>" +
            '<div class="row-ru">' + esc(ayahText(entry.ayah)) + "</div>" +
            '<div class="row-actions">' +
            '<button class="btn small" data-open="' + entry.item.id + '" data-ayah="' + key + '">Открыть</button>' +
            '<button class="icon-btn" data-unfav="' + key + '" aria-label="Убрать из избранного">' + ICONS.trash + "</button>" +
            "</div></article>"
          );
        })
        .join("");
      html += "</div>";
    }
    view.innerHTML = '<div id="page-root">' + html + "</div>";
    const root = $("#page-root");

    root.addEventListener("click", (e) => {
      const open = e.target.closest("[data-open]");
      if (open) {
        pendingScrollKey = open.dataset.ayah || null;
        location.hash = "#/read/" + open.dataset.open;
        return;
      }
      const un = e.target.closest("[data-unfav]");
      if (un) {
        state.favourites = state.favourites.filter((k) => k !== un.dataset.unfav);
        saveState();
        showToast("Убрано из избранного");
        renderFavourites();
      }
    });
  }

  // --------------------------------------------------------------- goals ----
  function renderGoals() {
    view.innerHTML =
      pageHead("Цели", "Маленькая ежедневная цель лучше большого рывка.") +
      '<section class="card goal-card">' +
      '<span class="eyebrow">Ежедневная цель</span>' +
      '<div id="goal-wheel"></div>' +
      '<p class="muted center small">Прокрутите, чтобы изменить</p>' +
      "</section>" +
      '<section class="card" id="goal-summary"></section>' +
      '<section class="card week-card"><span class="eyebrow">Последние 7 дней</span><div class="week-chart" id="week-chart"></div></section>';

    new window.WheelPicker(
      $("#goal-wheel"),
      Array.from({ length: 10 }, (_, i) => i + 1).map((n) => ({ value: n, label: ayahWord(n) })),
      {
        value: state.goal,
        itemHeight: 48,
        visibleItems: 5,
        ariaLabel: "Ежедневная цель в аятах",
        onChange: (n) => {
          state.goal = Number(n);
          saveState();
          renderGoalSummary();
          renderWeekChart();
        },
      }
    );
    renderGoalSummary();
    renderWeekChart();
  }

  function renderGoalSummary() {
    const box = $("#goal-summary");
    if (!box) return;
    const counts = countsByDay();
    const today = counts[todayKey()] || 0;
    const pct = Math.min(100, Math.round((today / state.goal) * 100));
    const streak = streakDays();
    const done = today >= state.goal;
    box.innerHTML =
      '<div class="goal-today">' +
      '<div class="ring" style="--p:' + pct + '"><span>' + today + "/" + state.goal + "</span></div>" +
      '<div class="goal-today-text">' +
      "<strong>" + (done ? "Цель на сегодня выполнена" : "Сегодня") + "</strong>" +
      '<p class="muted">' + today + " из " + state.goal + " " + plural(state.goal, "аята", "аятов", "аятов") + "</p>" +
      (streak
        ? '<p class="streak">Серия: ' + streak + " " + plural(streak, "день", "дня", "дней") + " подряд</p>"
        : '<p class="muted small">Заучите аят, чтобы начать серию.</p>') +
      "</div></div>";
  }

  function renderWeekChart() {
    const box = $("#week-chart");
    if (!box) return;
    const counts = countsByDay();
    const days = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const key = dayKey(d.getTime());
      days.push({ key, date: d, count: counts[key] || 0 });
    }
    box.innerHTML = days
      .map((day) => {
        const pct = Math.min(100, Math.round((day.count / state.goal) * 100));
        const done = day.count >= state.goal;
        return (
          '<div class="week-col' + (day.key === todayKey() ? " today" : "") + '">' +
          '<div class="week-bar-wrap"><div class="week-bar' + (done ? " done" : "") + '" style="height:' + (day.count ? Math.max(8, pct) : 0) + '%"></div></div>' +
          '<span class="week-label">' + day.date.toLocaleDateString("ru-RU", { weekday: "short" }) + "</span>" +
          '<span class="week-count">' + (day.count || "") + "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  // ------------------------------------------------------------- history ----
  function renderHistory() {
    const entries = Object.entries(state.memorized)
      .map(([key, ts]) => {
        const entry = AYAH_INDEX.get(key);
        return entry ? { key, ts, ayah: entry.ayah, item: entry.item } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.ts - a.ts);

    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const weekCount = entries.filter((e) => e.ts >= weekAgo).length;

    let html = pageHead("История", entries.length ? "Всё, что вы отметили заученным." : "");
    html +=
      '<div class="stat-row">' +
      '<div class="stat"><b>' + entries.length + "</b><span>заучено</span></div>" +
      '<div class="stat"><b>' + weekCount + "</b><span>за неделю</span></div>" +
      '<div class="stat"><b>' + state.favourites.length + "</b><span>в избранном</span></div>" +
      "</div>";

    if (!entries.length) {
      html += emptyState(ICONS.clock, "История пуста", "Отмечайте аяты галочкой в режиме заучивания — они появятся здесь.");
    } else {
      const groups = new Map();
      for (const e of entries) {
        const k = dayKey(e.ts);
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(e);
      }
      for (const [key, list] of groups) {
        html += '<h2 class="group-title">' + dayLabel(key) + ' <span class="muted">' + list.length + "</span></h2>";
        html += list
          .map(
            (e) =>
              '<article class="row-card hist-row">' +
              '<div class="row-head"><span class="row-title">' + esc(e.item.name) + '</span><span class="muted">' + e.key + "</span></div>" +
              '<div class="row-ar arabic" dir="rtl">' + esc(e.ayah.ar) + "</div>" +
              '<div class="row-actions">' +
              '<button class="btn small" data-open="' + e.item.id + '" data-ayah="' + e.key + '">Повторить</button>' +
              '<button class="icon-btn" data-unmem="' + e.key + '" aria-label="Убрать из истории">' + ICONS.trash + "</button>" +
              "</div></article>"
          )
          .join("");
      }
      html += '<button class="btn danger clear-history">Очистить историю</button>';
    }
    view.innerHTML = '<div id="page-root">' + html + "</div>";
    const root = $("#page-root");

    root.addEventListener("click", (e) => {
      const open = e.target.closest("[data-open]");
      if (open) {
        pendingScrollKey = open.dataset.ayah || null;
        location.hash = "#/read/" + open.dataset.open;
        return;
      }
      const un = e.target.closest("[data-unmem]");
      if (un) {
        delete state.memorized[un.dataset.unmem];
        saveState();
        renderHistory();
        return;
      }
      if (e.target.closest(".clear-history")) {
        if (confirm("Очистить историю заучивания? Избранное останется.")) {
          state.memorized = {};
          saveState();
          renderHistory();
        }
      }
    });
  }

  // ----------------------------------------------------------------- init ----
  window.addEventListener("hashchange", render);
  render();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();
