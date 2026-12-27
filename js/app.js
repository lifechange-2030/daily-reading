// 화면 그리기와 동작: 홈, 글 읽기(타이머·형광펜·퀴즈), 단어장. 내 기록과 대결은 pages.js
(function () {
  const LANGS = ["ko", "en", "de"];
  const LANG_KEY = "daily-reading:lang";
  const INDEX = window.ARTICLE_INDEX;
  const main = document.getElementById("main");
  const saved = localStorage.getItem(LANG_KEY);
  let lang = LANGS.includes(saved) ? saved : "ko";
  let session = null; // 지금 읽는 글의 시간·퀴즈 상태. 언어를 바꿔도 유지된다
  let drawId = 0;
  let field = null; // 홈에서 고른 분야(null이면 전체)
  let size = localStorage.getItem("daily-reading:size") || "normal";
  let font = localStorage.getItem("daily-reading:font") || "serif";
  let wordFilter = localStorage.getItem("daily-reading:words") || "unknown"; // 단어장에서 볼 것: unknown | learn | known | all
  document.documentElement.dataset.theme = localStorage.getItem("daily-reading:theme") || "dark";

  const ICONS = {
    logo: '<path d="M5 6h14M5 12h14M5 18h8"/>',
    page: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8"/>',
    book: '<path d="M12 6v14M2 4h6a4 4 0 0 1 4 4 4 4 0 0 1 4-4h6v14h-7a3 3 0 0 0-3 3 3 3 0 0 0-3-3H2z"/>',
    words: '<path d="M4 20 10 5l6 15M6 15h8M17 9h5M17 13h5M19 17h3"/>',
    log: '<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 17h15M9 8h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
    moon: '<path d="M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z"/>',
    arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
    duel: '<path d="M5 20v-8M12 20V4M19 20v-5"/>',
    pen: '<path d="M15 4l5 5L9 20H4v-5z"/>',
    home: '<path d="M4 11 12 4l8 7M6 9.5V20h4v-6h4v6h4V9.5"/>',
    save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    back: '<path d="m15 5-7 7 7 7"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    next: '<path d="m9 6 6 6-6 6"/>',
    pause: '<path d="M9 6v12M15 6v12"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  function icon(name) {
    const box = document.createElement("template");
    box.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
    return box.content.firstChild;
  }

  const t = () => window.UI[lang];

  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (k in n && k !== "lang") n[k] = v;
      else n.setAttribute(k, v);
    }
    n.append(...kids.filter((x) => x != null));
    return n;
  }

  function toast(msg) {
    const box = document.getElementById("toast");
    box.textContent = msg;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { box.textContent = ""; }, 4000);
  }

  function save(id, patch) {
    Store.save(id, patch).catch((e) => { console.error(e); toast(t().saveError); });
    shareSoon();
  }

  // 친구 방에 있으면 기록이 바뀔 때마다 잠시 뒤 요약을 올린다
  const summaryNow = () => Core.shared(Store.records(), INDEX, new Date());
  function shareSoon() {
    clearTimeout(shareSoon.timer);
    shareSoon.timer = setTimeout(() => Store.share(summaryNow()).catch(console.error), 3000);
  }

  function loadArticle(id) {
    window.ARTICLES = window.ARTICLES || {};
    if (window.ARTICLES[id]) return Promise.resolve(window.ARTICLES[id]);
    return new Promise((ok, fail) => {
      document.head.append(el("script", {
        src: "articles/" + id + ".js", onload: () => ok(window.ARTICLES[id]), onerror: () => fail(new Error(id))
      }));
    });
  }

  const route = () => location.hash.replace(/^#\/?/, "").split("/");
  const isDone = (id) => Boolean((Store.records()[id] || {}).date);
  // 읽은 글은 처음 읽는 데 걸린 시간도 보인다. 측정을 취소한 글(0초)은 "읽음"만
  const spent = (s) => (s ? " · " + t().duration(Math.floor(s / 3600), Math.floor(s / 60) % 60, s) : "");
  const metaLine = (m) => `${m.field[lang]} · ${m.date}${isDone(m.id) ? " · " + t().done + spent(Store.records()[m.id].seconds) : ""}`;
  const minutes = (m) => el("small", { className: "mins" }, t().minutes(Core.minutes(m.size, lang)));

  function langButtons() {
    return el("div", { className: "langs", role: "group", "aria-label": t().langLabel },
      ...LANGS.map((l) => el("button", {
        type: "button", "aria-pressed": String(l === lang), onclick: () => setLang(l)
      }, l.toUpperCase())));
  }

  function themeButton(props, ...kids) {
    const dark = document.documentElement.dataset.theme === "dark";
    return el("button", { type: "button", title: t().theme, "aria-label": t().theme, ...props, onclick: () => {
      const next = dark ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("daily-reading:theme", next);
      draw();
    } }, ...(kids.length ? kids : [icon(dark ? "sun" : "moon")]));
  }

  function drawTop(page) {
    const reading = page === "read";
    document.body.classList.toggle("reading", reading);
    const link = (key, href, name) => {
      const a = el("a", { href }, icon(name), t()[key]);
      if ((page === "notebook" ? "me" : page || "home") === key) a.setAttribute("aria-current", "page");
      return a;
    };
    document.getElementById("nav").replaceChildren(
      link("home", "#/", "book"), link("duel", "#/duel", "duel"), link("words", "#/words", "words"), link("me", "#/me", "log"));
    document.getElementById("top").replaceChildren(...(reading ? readerTop() : [el("div", { className: "bar" },
      el("a", { className: "brand", href: "#/" }, el("b", {}, icon("logo")), t().name),
      langButtons(),
      Store.userId() ? el("a", { className: "round", href: "#/me", title: t().me, "aria-label": t().me }, icon("user"))
        : el("a", { className: "login", href: "#/me" }, t().signIn),
      themeButton({ className: "round" }))]));
  }

  function readerTop() {
    const s = session || {};
    const pick = (label, key, now, options, set) => el("label", {}, el("span", {}, label),
      el("select", { onchange: (e) => { set(e.target.value); localStorage.setItem(key, e.target.value); draw(); } },
        ...Object.entries(options).map(([v, text]) => el("option", { value: v, selected: v === now }, text))));
    const today = new Date();
    const days = Core.daily(Store.records(), INDEX);
    const week = Core.total(days, Core.daysAgo(today, 6), Core.dateKey(today)).seconds + pending;
    const menu = el("details", { className: "tools", open: Boolean(s.tools), ontoggle: () => { s.tools = menu.open; } },
      el("summary", { "aria-label": t().textTools, title: t().textTools }, lang === "ko" ? "가가" : "Aa"),
      el("div", { className: "menu" },
        pick(t().font, "daily-reading:font", font, t().fonts, (v) => { font = v; }),
        pick(t().textSize, "daily-reading:size", size, t().sizes, (v) => { size = v; }),
        el("div", { className: "marks-tools" },
          el("button", { type: "button", onclick: () => { menu.open = false; Marker.choose(); } }, icon("pen"), t().mark), Marker.status),
        s.running ? el("button", { type: "button", onclick: toggleTiming }, s.stopped ? t().timeStart : t().timeCancel) : null,
        el("a", { href: "#/me" }, t().week, el("strong", {}, t().minSec(Math.floor(week / 60), week % 60))),
        el("div", { className: "shortcuts" }, themeButton({ className: "round" }),
          el("a", { className: "round", href: "#/", title: t().toHome, "aria-label": t().toHome }, icon("home")))));
    return [
      el("div", { className: "bar" },
        el("a", { className: "round", href: "#/", "aria-label": t().back }, icon("back")),
        el("strong", {}, t().today),
        langButtons(),
        menu),
      el("div", { className: "track" }, el("i"))
    ];
  }

  function setLang(l) {
    lang = l;
    localStorage.setItem(LANG_KEY, l);
    draw();
  }

  function home() {
    const isBook = (m) => m.field.en === "Literature";
    const picks = [INDEX.find(isBook), INDEX.find((m) => !isBook(m))].filter(Boolean);
    const card = (cls, name, m) => el("a", { className: "choice-card " + cls, href: "#/read/" + m.id }, icon(name),
      el("span", {}, el("small", {}, isBook(m) ? t().todayBook : t().challenge), el("strong", {}, m.title[lang]), el("em", {}, t().minutes(Core.minutes(m.size, lang)) + " · " + m.field[lang])), icon("arrow"));
    const fields = [...new Map(INDEX.map((m) => [m.field.en, m.field])).values()];
    const tab = (value, label) => el("button", {
      type: "button", "aria-pressed": String(field === value), onclick: () => { field = value; draw(); }
    }, label);
    // 유튜브 글은 영상 썸네일, 나머지 글이나 썸네일을 못 받은 때는 직접 그린 표지
    const cover = (m) => {
      const drawn = "articles/" + m.id + ".svg";
      const img = el("img", { src: m.video ? `https://i.ytimg.com/vi/${m.video}/hq720.jpg` : drawn, alt: "" });
      if (m.video) {
        img.addEventListener("error", () => { img.src = drawn; }, { once: true });
        // 큰 썸네일이 없는 영상(생방송 등)은 폭 120의 회색 그림이 오므로 작은 썸네일로 바꾼다
        img.addEventListener("load", () => { if (img.naturalWidth === 120) img.src = `https://i.ytimg.com/vi/${m.video}/hqdefault.jpg`; }, { once: true });
      }
      return img;
    };
    const tile = (m) => el("li", {}, el("a", { href: "#/read/" + m.id },
      cover(m),
      el("div", {}, el("strong", {}, m.title[lang], minutes(m)), m.published ? el("small", {}, t().published(m.published)) : null, el("span", {}, metaLine(m)))));
    return [
      el("h1", {}, t().heading),
      el("div", { className: "cards" },
        ...picks.map((m) => card(isBook(m) ? "two" : "", isBook(m) ? "book" : "page", m))),
      el("section", { style: "margin-top: 40px" },
        el("div", { className: "tabs" }, tab(null, t().all), ...fields.map((f) => tab(f.en, f[lang]))),
        el("ul", { className: "tiles" }, ...INDEX.filter((m) => !field || m.field.en === field).map(tile)))
    ];
  }

  // 아는 단어는 글마다 "words-글번호", 외울 단어는 "learn-글번호" 기록의 marks에 저장한다(Firestore 규칙이 허용하는 칸)
  const WORD_RECORD = { known: "words-", learn: "learn-" };
  const wordMarks = (kind, id) => (Store.records()[WORD_RECORD[kind] + id] || {}).marks || [];
  // 저장된 목록을 받기 전에 누르면 덮어쓰게 되므로 그동안은 막는다
  const canCheck = () => Store.status() !== "loading" && !(Store.status() === "error" && Store.userId());

  function wordList(id, a, onToggle) {
    const row = (w) => {
      const boxes = {};
      const set = (kind, on) => {
        const marks = wordMarks(kind, id);
        if (marks.includes(w.term) !== on) save(WORD_RECORD[kind] + id, { marks: on ? [...marks, w.term] : marks.filter((x) => x !== w.term) });
        boxes[kind].checked = on;
        node.classList.toggle(kind, on);
      };
      // 한 단어는 외울 단어이거나 아는 단어이거나 둘 중 하나다
      const check = (kind, other) => {
        boxes[kind] = el("input", { type: "checkbox", disabled: !canCheck(), checked: wordMarks(kind, id).includes(w.term), "aria-label": t()[kind] + ": " + w.term, onchange: (e) => {
          set(kind, e.target.checked);
          if (e.target.checked) set(other, false);
          if (onToggle) onToggle();
        } });
        return el("label", {}, boxes[kind], t()[kind]);
      };
      const pair = (code, text) => el("dd", {}, el("span", { className: "tag" }, code), el("span", { lang: code.toLowerCase() }, text));
      const node = el("div", { className: "word" },
        el("dt", { lang: "en" }, w.term),
        el("dd", { className: "know" }, check("learn", "known"), check("known", "learn")),
        pair("EN", w.en), pair("KO", w.ko), pair("DE", w.de),
        el("dd", { className: "ex", lang: "en" }, Core.sentenceWith(a.body.en, w.inText)));
      for (const kind in boxes) node.classList.toggle(kind, boxes[kind].checked);
      return node;
    };
    return el("dl", { className: "words" }, ...a.words.map(row));
  }

  async function words() {
    const all = await Promise.all(INDEX.map((m) => loadArticle(m.id)));
    const tabs = ["unknown", "learn", "known", "all"].map((v) => el("button", { type: "button", onclick: () => {
      wordFilter = v;
      localStorage.setItem("daily-reading:words", v);
      refresh();
      scrollTo(0, 0);
    } }));
    const box = el("div", { className: "wordbook" });
    const refresh = () => {
      const total = box.querySelectorAll(".word").length;
      const known = box.querySelectorAll(".word.known").length;
      const count = { unknown: total - known, learn: box.querySelectorAll(".word.learn").length, known, all: total };
      box.setAttribute("data-show", wordFilter);
      Object.keys(count).forEach((v, i) => {
        tabs[i].replaceChildren(t().wordTabs[v] + " ", el("span", {}, String(count[v])));
        tabs[i].setAttribute("aria-pressed", String(v === wordFilter));
      });
      empty.textContent = wordFilter === "learn" ? t().learnEmpty : t().wordsEmpty;
      empty.hidden = count[wordFilter] > 0;
    };
    const empty = el("p", {});
    box.append(...INDEX.map((m, i) => el("section", {},
      el("h2", {}, el("a", { href: "#/read/" + m.id }, m.title[lang])), wordList(m.id, all[i], refresh))));
    refresh();
    return [el("h1", {}, t().words), el("div", { className: "tabs counts" }, ...tabs), empty, box];
  }

  async function read(id) {
    const m = INDEX.find((x) => x.id === id);
    if (!m) throw new Error("없는 글: " + id);
    const a = await loadArticle(id);
    if (!session || session.id !== id) session = { id, seconds: 0, running: true, counted: {}, picks: [], checked: false, ...(isDone(id) ? {} : unfinished(id)) };
    if (!rivals && Store.roomCode()) loadRivals();
    const s = session;

    const body = Marker.body(id, `body ${size} ${font}`, a.body[lang]);
    const paragraphs = [...body.children];
    for (const f of a.figures || []) paragraphs[f.after].after(figure(f));

    return [el("article", { className: "read" },
      el("p", { className: "meta" }, el("span", { className: "chip" }, m.field[lang]), m.date + (isDone(id) ? " · " + t().done : ""), bookmark(id)),
      el("h1", {}, m.title[lang], minutes(m)),
      el("p", { className: "meta" }, a.source.publisher + (m.published ? " · " + t().published(m.published) : "")),
      a.opinion ? el("p", { className: "only" }, t().videoOnly(a.facts) + (a.caution ? " " + a.caution[lang] : "")) : null,
      body,
      el("p", { className: "source meta" }, t().source + ": ",
        el("a", { href: a.source.url, target: "_blank", rel: "noopener" }, a.source.title),
        ` · ${a.source.publisher} · ${a.source.date}. ${t().sourceNote}`),
      s.running ? dock(m) : null,
      s.running ? null : quiz(a, body),
      s.running ? null : el("section", {}, el("h2", {}, t().note), Pages.noteBox(id)),
      a.summary ? summary(a) : null,
      a.opinion ? opinion(a) : null,
      a.facts ? facts(a) : null,
      el("section", {}, el("h2", {}, t().wordsIn), wordList(id, a)))];
  }

  // 본문 중간 그림: 그림 하나에 세 언어의 낱말을 끼운다. {0}은 labels[0]이고 "|"에서 줄을 바꾼다
  function figure(f) {
    const { title, caption, labels } = f[lang];
    const box = document.createElement("template");
    box.innerHTML = f.svg;
    const svg = box.content.firstElementChild;
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", [title, ...labels].join(". ").replaceAll("|", " "));
    for (const text of svg.querySelectorAll("text")) {
      const lines = text.textContent.replace(/\{(\d+)\}/g, (_, i) => labels[i]).split("|");
      text.replaceChildren(...lines.map((line, i) => {
        const part = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
        part.setAttribute("x", text.getAttribute("x"));
        part.setAttribute("dy", (i ? 1.3 : 0.35 - 0.65 * (lines.length - 1)) + "em"); // y가 글 덩어리의 한가운데다
        part.textContent = line;
        return part;
      }));
    }
    return el("figure", {}, el("strong", {}, title), svg, el("figcaption", {}, caption));
  }

  function bookmark(id) {
    const button = el("button", { type: "button", className: "bookmark", onclick: () => {
      save(id, { saved: !(Store.records()[id] || {}).saved });
      paint();
    } });
    const paint = () => {
      const on = Boolean((Store.records()[id] || {}).saved);
      button.setAttribute("aria-pressed", String(on));
      button.replaceChildren(icon("save"), on ? t().savedText : t().saveText);
    };
    paint();
    return button;
  }

  // 영상 순서대로는 접어 둔다. 화면을 다시 그려도 펼친 상태를 지키려고 펼친 글을 기억한다
  let flowOpen = null;
  function summary(a) {
    return el("section", { id: "summary" }, el("h2", {}, t().summary),
      el("p", { className: "meta" }, t().summaryNote),
      el("h3", {}, t().gist),
      el("ul", {}, ...a.summary.gist[lang].map((x) => el("li", {}, x))),
      el("details", { className: "flow", open: flowOpen === a, ontoggle: (e) => { if (e.target.isConnected) flowOpen = e.target.open ? a : null; } },
        el("summary", {}, el("h3", {}, t().flow), icon("down")),
        ...a.summary.parts.map((p) => el("div", { className: "part" },
        el("a", { href: `${a.source.url}&t=${p.at}s`, target: "_blank", rel: "noopener", "aria-label": t().watchFrom(clock(p.at)) }, clock(p.at)),
        el("h4", {}, p[lang].h),
        el("p", {}, p[lang].p)))));
  }

  // 글쓴이(Claude)의 의견: 영상 내용만 담은 본문과 섞이지 않게 따로 둔다
  function opinion(a) {
    const parts = a.opinion[lang].map((p) => p.startsWith("## ") ? el("h3", {}, p.slice(3)) : el("p", {}, p));
    const box = el("div", { className: `body ${size} sans` }, ...parts);
    for (const f of a.opinion.figures || []) parts[f.after].after(figure(f));
    return el("section", { id: "opinion" }, el("h2", {}, t().opinion), el("p", { className: "meta" }, t().opinionNote), box);
  }

  // 사실 확인: 영상의 주장마다 판정과 근거 링크
  function facts(a) {
    return el("section", { id: "facts" }, el("h2", {}, t().facts),
      el("p", { className: "meta" }, t().factsNote),
      ...a.facts.map((f) => el("div", { className: "fact" },
        el("span", { className: "verdict " + f.verdict }, t().verdicts[f.verdict]),
        el("h3", {}, f[lang].claim),
        el("p", {}, f[lang].why),
        el("ul", {}, ...f.links.map((x) => el("li", {}, el("a", { href: x.url, target: "_blank", rel: "noopener" }, x.title)))))));
  }

  const clock = (s) => (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + Core.formatTime(s % 3600);

  // 아직 저장하지 않은 시간까지 더한 오늘·전체·최근 7일 읽은 시간
  function sums() {
    const now = new Date();
    const days = Core.daily(Store.records(), INDEX);
    const from = (d) => Core.total(days, d, Core.dateKey(now)).seconds + pending;
    return { today: from(Core.dateKey(now)), all: from(null), week: from(Core.daysAgo(now, 6)) };
  }

  // 대결 방 친구들의 최근 7일 읽은 시간. 내 순위를 매길 때 쓴다
  let rivals = null;
  async function loadRivals() {
    rivals = [];
    try {
      const from = Core.daysAgo(new Date(), 6);
      rivals = (await Store.members()).filter((x) => !x.mine)
        .map((x) => Object.entries(x.days).reduce((n, [d, v]) => n + (d >= from ? v.s : 0), 0));
      tick();
    } catch (e) { console.error(e); }
  }
  const place = (week) => 1 + rivals.filter((s) => s > week).length;

  // 다 읽지 않고 나간 글은 하루 안에 돌아오면 재던 시간을 이어서 잰다
  const TIMING_KEY = "daily-reading:timing";
  const timings = () => JSON.parse(localStorage.getItem(TIMING_KEY) || "{}");
  function unfinished(id) {
    const x = timings()[id];
    return x && Date.now() - x.at < 86400000 ? { seconds: x.seconds, counted: x.counted } : {};
  }
  function keepTiming(on) {
    const all = Object.fromEntries(Object.entries(timings()).filter(([, x]) => Date.now() - x.at < 86400000));
    delete all[session.id];
    if (on) all[session.id] = { seconds: session.seconds, counted: session.counted, at: Date.now() };
    localStorage.setItem(TIMING_KEY, JSON.stringify(all));
  }

  // 측정 취소: 이 글에서 잰 시간을 오늘 기록에서도 뺀다. 다시 누르면 처음부터 잰다
  function toggleTiming() {
    session.stopped = !session.stopped;
    if (session.stopped) {
      pending = 0;
      for (const [day, n] of Object.entries(session.counted)) Store.addSeconds(day, -n).catch(console.error);
      shareSoon();
    }
    session.counted = {};
    session.seconds = 0;
    keepTiming(false);
    draw();
  }

  function dock(m) {
    const box = el("div", { className: "dock" + (session.folded ? " folded" : "") },
      el("a", { className: "live", href: "#/me" }, ...["today", "all", "week"].map((k) => el("span", {}, el("span", {}), el("strong", { className: k })))),
      el("button", { type: "button", className: "round fold", "aria-label": t().fold, onclick: () => {
        session.folded = !session.folded;
        box.classList.toggle("folded", session.folded);
      } }, icon("down")),
      el("div", {}, el("span", { className: "pos" }), el("span", { className: "time", role: "timer" })),
      session.stopped ? null : el("button", { type: "button", className: "round pause", onclick: () => {
        const stop = !resting();
        session.paused = stop ? Date.now() : 0;
        lastMove = Date.now();
        tick();
      } }),
      el("button", { type: "button", className: "btn", onclick: () => finish(m.id) }, t().finish),
      el("small", { role: "status" }));
    tick(box);
    return box;
  }

  // 읽는 중 막대의 시간을 새로 적는다
  function tick(box = main.querySelector(".dock")) {
    if (!box || !session) return;
    const x = sums();
    const rest = resting() && !session.stopped;
    const race = rivals && rivals.length;
    const put = (at, text) => { const n = box.querySelector(at); if (n.textContent !== text) n.textContent = text; };
    const cell = (k, label, value) => { put(`.live span:has(> .${k}) > span`, label); put(".live ." + k, value); };
    cell("today", t().todayShort, clock(x.today));
    cell("all", t().allTime, clock(x.all));
    cell("week", race ? t().weekRank : t().periods.week, race ? t().place(place(x.week)) : clock(x.week));
    put(".time", (rest ? "Ⅱ " : "") + clock(session.seconds));
    put("small", rest ? t().resting : "");
    const button = box.querySelector(".pause");
    if (button && button.dataset.rest !== String(rest)) {
      button.dataset.rest = rest;
      button.title = rest ? t().resume : t().pause;
      button.setAttribute("aria-label", button.title);
      button.replaceChildren(icon(rest ? "play" : "pause"));
    }
  }

  // 다 읽었어요를 누르면 이번 글, 오늘, 전체 기록을 창으로 보여 준다. 닫으면 퀴즈가 나온다
  function recap(m, seconds) {
    const x = sums();
    const took = (s) => t().took(Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60);
    const next = INDEX.find((o) => !isDone(o.id) && o.id !== m.id);
    const streak = Core.streak(INDEX.filter((o) => isDone(o.id)).map((o) => Store.records()[o.id].date), new Date());
    const box = el("dialog", { id: "recap", "aria-labelledby": "recap-title", onclose: () => box.remove(), onclick: (e) => { if (e.target === box || e.target.closest("a")) box.close(); } },
      el("div", { className: "inner" },
        el("button", { type: "button", className: "round", "aria-label": t().close, onclick: () => box.close() }, icon("close")),
        el("div", { className: "title" }, el("img", { src: "icons/apple-touch-icon.png", alt: "", width: 48, height: 48 }), el("h2", { id: "recap-title" }, t().recapTitle)),
        el("p", {}, m.title[lang]),
        el("p", { className: "facts" }, t().length(m.size[lang].toLocaleString(lang)) + (seconds ? " · " + took(seconds) : "")),
        next ? el("a", { className: "readnext", href: "#/read/" + next.id }, el("span", {}, t().readNext), el("strong", {}, next.title[lang]), icon("next")) : null,
        el("div", { className: "sums" },
          el("p", {}, `${t().todayShort} ${took(x.today)} · ${t().total} ${took(x.all)}`),
          el("p", {}, rivals && rivals.length ? t().weekPlace(rivals.length + 1, place(x.week)) : `${t().periods.week} ${took(x.week)}`),
          el("p", {}, t().streakLine(streak))),
        el("a", { className: "btn", href: "#/me" }, t().seeRecord),
        el("button", { type: "button", className: "btn quiet", onclick: () => box.close() }, t().toQuiz)));
    document.body.append(box);
    box.showModal();
  }

  async function finish(id) {
    session.running = false;
    const before = Store.records()[id] || {};
    flushTime();
    // 다시 읽어도 처음 읽은 날과 시간을 남긴다. 다시 읽은 시간은 날짜별 시간에 더해진다
    if (!before.date) save(id, { date: Core.dateKey(new Date()), seconds: session.seconds, lang });
    keepTiming(false);
    await draw();
    document.getElementById("quiz").scrollIntoView();
    recap(INDEX.find((x) => x.id === id), session.seconds);
  }

  function quiz(a, body) {
    const s = session;
    const button = el("button", { type: "submit", className: "btn" }, s.checked ? t().again : t().check);
    const sync = () => { button.disabled = !s.checked && a.quiz.some((_, i) => s.picks[i] == null); };
    sync();
    const total = a.quiz.length;
    const score = () => a.quiz.filter((q, i) => s.picks[i] === q.answer).length;

    const question = (q, i) => el("fieldset", { disabled: s.checked },
      el("legend", {}, `${i + 1}. ${q[lang].q}`),
      ...q[lang].choices.map((c, j) => {
        const right = s.checked && j === q.answer;
        const wrong = s.checked && j === s.picks[i] && !right;
        return el("label", { className: "choice" + (right ? " right" : wrong ? " wrong" : "") },
          el("input", { type: "radio", name: "q" + i, checked: s.picks[i] === j, onchange: () => { s.picks[i] = j; sync(); } }),
          el("span", {}, c),
          right || wrong ? el("b", {}, right ? t().right : t().wrong) : null);
      }));

    const why = (q) => el("div", { className: "why" }, el("p", {}, q[lang].why),
      el("button", { type: "button", onclick: () => {
        const p = body.querySelectorAll(":scope > :not(figure)")[q.paragraph];
        p.scrollIntoView({ block: "center" });
        p.classList.add("flash");
        setTimeout(() => p.classList.remove("flash"), 2500);
      } }, t().evidence));

    const submit = async (e) => {
      e.preventDefault();
      if (s.checked) {
        s.picks = [];
        s.checked = false;
      } else {
        s.checked = true;
        if (!(Store.records()[s.id] || {}).total) save(s.id, { score: score(), total }); // 첫 풀이만 기록한다
      }
      await draw();
      document.getElementById("quiz").scrollIntoView();
    };

    return el("section", { id: "quiz" }, el("h2", {}, t().quiz),
      el("form", { onsubmit: submit },
        s.checked ? el("p", { className: "score" }, t().score(score(), total)) : null,
        ...a.quiz.map((q, i) => el("div", { className: "q" }, question(q, i), s.checked ? why(q) : null)),
        button));
  }

  const Marker = window.makeMarker({ el, t, getLang: () => lang, save });
  const Pages = window.makePages({ el, icon, t, getLang: () => lang, save, draw, isDone, loadArticle, toast, summaryNow });

  async function draw() {
    const mine = ++drawId;
    const [page, id] = route();
    document.documentElement.lang = lang;
    document.title = t().name;
    if (page !== "read") session = rivals = null;
    let nodes;
    try {
      nodes = page === "read" ? await read(id) : page === "words" ? await words() : page === "me" ? Pages.me()
        : page === "notebook" ? await Pages.notebook() : page === "duel" ? await Pages.duel(id) : home();
    } catch (e) {
      console.error(e);
      nodes = [el("p", {}, page === "duel" ? t().duelError : t().articleError)];
    }
    if (mine !== drawId) return; // 그리는 사이 다른 화면으로 옮겨 감
    Marker.hide();
    drawTop(page);
    main.replaceChildren(...nodes.filter(Boolean));
    updateProgress();
  }

  function updateProgress() {
    const body = main.querySelector(".body");
    if (!body) return;
    const r = body.getBoundingClientRect();
    const done = Math.round(Math.min(1, Math.max(0, (innerHeight - r.top) / r.height)) * 100) + "%";
    document.querySelector(".track i").style.width = done;
    const pos = main.querySelector(".dock .pos");
    if (pos) pos.textContent = done === "100%" ? t().bodyEnd : t().bodyAt(done);
  }

  // 읽은 시간을 재서 오늘 기록에 더한다. 90초 동안 아무 움직임이 없거나 멈춤 버튼을 누르면 멈추고, 화면을 누르거나 스크롤하면 잇는다
  const IDLE = 90000;
  let lastMove = Date.now();
  let pending = 0;
  const resting = () => Boolean(session && session.paused) || Date.now() - lastMove > IDLE;
  function moved(e) {
    if (e.target.closest && e.target.closest(".pause")) return; // 멈춤 버튼은 스스로 처리한다
    if (e.type === "scroll" && session && Date.now() - session.paused < 800) return; // 멈춘 직후 남은 관성 스크롤
    const rested = resting();
    lastMove = Date.now();
    if (session) session.paused = 0;
    if (rested) tick();
  }
  for (const name of ["scroll", "pointerdown", "keydown", "touchstart"]) addEventListener(name, moved, { passive: true });
  function flushTime() {
    if (!pending || Store.status() === "loading") return;
    const day = "day-" + Core.dateKey(new Date());
    Store.addSeconds(day, pending).catch((e) => { console.error(e); });
    if (session) session.counted[day] = (session.counted[day] || 0) + pending;
    pending = 0;
    if (session && session.running) keepTiming(true);
    shareSoon();
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) flushTime(); else refreshIndex(); });
  addEventListener("pagehide", flushTime);

  // 켜 둔 화면으로 돌아오거나 홈으로 가면 글 목록을 다시 받아 새 글을 보여 준다(주소에 시각을 붙여 저장된 옛 목록을 피한다)
  function refreshIndex() {
    const script = el("script", { src: "articles/index.js?t=" + Date.now(), onload: () => {
      const fresh = window.ARTICLE_INDEX;
      window.ARTICLE_INDEX = INDEX;
      script.remove();
      if (fresh === INDEX || JSON.stringify(fresh) === JSON.stringify(INDEX)) return;
      INDEX.splice(0, INDEX.length, ...fresh);
      if (!route()[0]) draw();
    }, onerror: () => script.remove() });
    document.head.append(script);
  }

  setInterval(() => {
    if (!session || !session.running || session.stopped || document.hidden) return;
    if (!resting()) {
      session.seconds++;
      if (++pending >= 30) flushTime();
    }
    tick();
  }, 1000);

  // 가가 메뉴는 바깥을 누르거나 Esc를 누르면 닫는다
  const closeMenu = () => { const menu = document.querySelector("details.tools[open]"); if (menu) menu.open = false; };
  addEventListener("pointerdown", (e) => { if (!e.target.closest || !e.target.closest("details.tools")) closeMenu(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

  addEventListener("scroll", updateProgress, { passive: true });
  addEventListener("hashchange", async () => { flushTime(); await draw(); scrollTo(0, 0); if (!route()[0]) refreshIndex(); });
  Store.onChange(draw);
  Store.start();
  draw();
  refreshIndex();
})();
