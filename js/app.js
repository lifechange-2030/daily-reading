// 화면 그리기와 동작: 홈, 글 읽기(타이머·형광펜·퀴즈), 단어장, 내 기록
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
  let wordFilter = localStorage.getItem("daily-reading:words") || "unknown"; // 단어장에서 볼 것: unknown | known | all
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
    back: '<path d="m15 5-7 7 7 7"/>',
    down: '<path d="m6 9 6 6 6-6"/>'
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
  const metaLine = (m) => `${m.field[lang]} · ${t().minutes(m.minutes)} · ${m.date}${isDone(m.id) ? " · " + t().done : ""}`;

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
      if ((page || "home") === key) a.setAttribute("aria-current", "page");
      return a;
    };
    document.getElementById("nav").replaceChildren(
      link("home", "#/", "book"), link("words", "#/words", "words"), link("me", "#/me", "log"));
    document.getElementById("top").replaceChildren(...(reading ? readerTop() : [el("div", { className: "bar" },
      el("a", { className: "brand", href: "#/" }, el("b", {}, icon("logo")), t().name),
      langButtons(),
      el("a", { className: "round", href: "#/me", title: t().me, "aria-label": t().me }, icon("user")),
      themeButton({ className: "round" }))]));
  }

  function readerTop() {
    const s = session || {};
    const tools = el("div", { className: "tools", hidden: !s.tools },
      el("select", { "aria-label": t().textTools, onchange: (e) => {
        size = e.target.value;
        localStorage.setItem("daily-reading:size", size);
        draw();
      } }, ...["small", "normal", "large"].map((v, i) => el("option", { value: v, selected: v === size }, t().sizes[i]))),
      el("button", { type: "button", "aria-pressed": String(Boolean(s.marking)), onclick: () => { s.marking = !s.marking; draw(); } }, t().mark),
      themeButton({}, t().theme),
      s.marking ? el("span", { className: "meta" }, t().markHint) : "");
    return [
      el("div", { className: "bar" },
        el("a", { className: "round", href: "#/", "aria-label": t().back }, icon("back")),
        el("strong", {}, t().today),
        langButtons(),
        el("button", { type: "button", className: "round size", "aria-label": t().textTools, "aria-expanded": String(Boolean(s.tools)),
          onclick: () => { s.tools = !s.tools; draw(); } }, lang === "ko" ? "가가" : "Aa")),
      el("div", { className: "track" }, el("i")),
      tools
    ];
  }

  function setLang(l) {
    lang = l;
    localStorage.setItem(LANG_KEY, l);
    draw();
  }

  function home() {
    const card = (cls, name, m) => el("a", { className: "choice-card " + cls, href: "#/read/" + m.id }, icon(name),
      el("span", {}, el("small", {}, t().challenge), el("strong", {}, t().minutesText(m.minutes)), el("em", {}, m.title[lang])), icon("arrow"));
    const fields = [...new Map(INDEX.map((m) => [m.field.en, m.field])).values()];
    const tab = (value, label) => el("button", {
      type: "button", "aria-pressed": String(field === value), onclick: () => { field = value; draw(); }
    }, label);
    // 유튜브 글은 영상 썸네일, 나머지 글이나 썸네일을 못 받은 때는 직접 그린 표지
    const cover = (m) => {
      const drawn = "articles/" + m.id + ".svg";
      const img = el("img", { src: m.video ? `https://i.ytimg.com/vi/${m.video}/hq720.jpg` : drawn, alt: "" });
      if (m.video) img.addEventListener("error", () => { img.src = drawn; }, { once: true });
      return img;
    };
    const tile = (m) => el("li", {}, el("a", { href: "#/read/" + m.id },
      cover(m),
      el("div", {}, el("strong", {}, m.title[lang]), m.published ? el("small", {}, t().published(m.published)) : null, el("span", {}, metaLine(m)))));
    return [
      el("h1", {}, t().heading),
      el("div", { className: "cards" },
        card("", "page", INDEX[0]),
        card("two", "book", INDEX[1])),
      el("section", { style: "margin-top: 40px" },
        el("div", { className: "tabs" }, tab(null, t().all), ...fields.map((f) => tab(f.en, f[lang]))),
        el("ul", { className: "tiles" }, ...INDEX.filter((m) => !field || m.field.en === field).map(tile)))
    ];
  }

  // 아는 단어는 글마다 "words-글번호" 기록의 marks에 단어로 저장한다(Firestore 규칙이 허용하는 칸)
  const knownWords = (id) => (Store.records()["words-" + id] || {}).marks || [];
  // 저장된 목록을 받기 전에 누르면 덮어쓰게 되므로 그동안은 막는다
  const canCheck = () => Store.status() !== "loading" && !(Store.status() === "error" && Store.userId());

  function wordList(id, a, onToggle) {
    const row = (w) => {
      const known = knownWords(id).includes(w.term);
      const toggle = (e) => {
        const rest = knownWords(id).filter((x) => x !== w.term);
        save("words-" + id, { marks: e.target.checked ? [...rest, w.term] : rest });
        e.target.closest(".word").classList.toggle("known", e.target.checked);
        if (onToggle) onToggle();
      };
      const pair = (code, text) => el("dd", {}, el("span", { className: "tag" }, code), el("span", { lang: code.toLowerCase() }, text));
      return el("div", { className: "word" + (known ? " known" : "") },
        el("dt", { lang: "en" }, w.term),
        el("dd", { className: "know" }, el("label", {},
          el("input", { type: "checkbox", checked: known, disabled: !canCheck(), "aria-label": t().know + ": " + w.term, onchange: toggle }), t().know)),
        ...(lang === "en" ? [el("dd", {}, w.en)] : [pair("DE", w.de), pair("KO", w.ko)]),
        el("dd", { className: "ex", lang: "en" }, Core.sentenceWith(a.body.en, w.inText)));
    };
    return el("dl", { className: "words" }, ...a.words.map(row));
  }

  async function words() {
    const all = await Promise.all(INDEX.map((m) => loadArticle(m.id)));
    const tabs = ["unknown", "known", "all"].map((v) => el("button", { type: "button", onclick: () => {
      wordFilter = v;
      localStorage.setItem("daily-reading:words", v);
      refresh();
      scrollTo(0, 0);
    } }));
    const box = el("div", { className: "wordbook" });
    const refresh = () => {
      const total = box.querySelectorAll(".word").length;
      const known = box.querySelectorAll(".word.known").length;
      const count = { unknown: total - known, known, all: total };
      box.setAttribute("data-show", wordFilter);
      Object.keys(count).forEach((v, i) => {
        tabs[i].textContent = `${t().wordTabs[v]} ${count[v]}`;
        tabs[i].setAttribute("aria-pressed", String(v === wordFilter));
      });
      empty.hidden = count[wordFilter] > 0;
    };
    const empty = el("p", {}, t().wordsEmpty);
    box.append(...INDEX.map((m, i) => el("section", {},
      el("h2", {}, el("a", { href: "#/read/" + m.id }, m.title[lang])), wordList(m.id, all[i], refresh))));
    refresh();
    return [el("h1", {}, t().words), el("div", { className: "tabs" }, ...tabs), empty, box];
  }

  async function read(id) {
    const m = INDEX.find((x) => x.id === id);
    if (!m) throw new Error("없는 글: " + id);
    const a = await loadArticle(id);
    if (!session || session.id !== id) session = { id, seconds: 0, running: true, marking: false, picks: [], checked: false };
    const s = session;

    const body = el("div", { className: "body " + size + (s.marking ? " marking" : "") }, ...a.body[lang].map((text, i) => {
      if (text.startsWith("## ")) return el("h2", {}, text.slice(3));
      const p = el("p", {}, el("span", {}, text));
      const paint = () => p.classList.toggle("marked", ((Store.records()[id] || {}).marks || []).includes(i));
      const toggle = () => {
        if (!s.marking) return;
        const marks = (Store.records()[id] || {}).marks || [];
        save(id, { marks: marks.includes(i) ? marks.filter((x) => x !== i) : [...marks, i] });
        paint();
      };
      p.addEventListener("click", toggle);
      p.addEventListener("keydown", (e) => { if (e.key === "Enter") toggle(); });
      if (s.marking) p.tabIndex = 0;
      paint();
      return p;
    }));

    return [el("article", { className: "read" },
      el("p", { className: "meta" }, el("span", { className: "chip" }, m.field[lang]), `${t().minutes(m.minutes)} · ${m.date}` + (isDone(id) ? " · " + t().done : "")),
      el("h1", {}, m.title[lang]),
      el("p", { className: "meta" }, a.source.publisher + (m.published ? " · " + t().published(m.published) : "")),
      body,
      el("p", { className: "source meta" }, t().source + ": ",
        el("a", { href: a.source.url, target: "_blank", rel: "noopener" }, a.source.title),
        ` · ${a.source.publisher} · ${a.source.date}. ${t().sourceNote}`),
      s.running ? dock(m) : null,
      s.running ? null : quiz(a, body),
      a.summary ? summary(a) : null,
      el("section", {}, el("h2", {}, t().wordsIn), wordList(id, a)))];
  }

  function summary(a) {
    const clock = (s) => (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + Core.formatTime(s % 3600);
    return el("section", { id: "summary" }, el("h2", {}, t().summary),
      el("p", { className: "meta" }, t().summaryNote),
      el("h3", {}, t().gist),
      el("ul", {}, ...a.summary.gist[lang].map((x) => el("li", {}, x))),
      el("h3", {}, t().flow),
      ...a.summary.parts.map((p) => el("div", { className: "part" },
        el("a", { href: `${a.source.url}&t=${p.at}s`, target: "_blank", rel: "noopener", "aria-label": t().watchFrom(clock(p.at)) }, clock(p.at)),
        el("h4", {}, p[lang].h),
        el("p", {}, p[lang].p))));
  }

  function dock(m) {
    const box = el("div", { className: "dock" + (session.folded ? " folded" : "") },
      el("button", { type: "button", className: "round", "aria-label": t().fold, onclick: () => {
        session.folded = !session.folded;
        box.classList.toggle("folded", session.folded);
      } }, icon("down")),
      el("div", {}, el("span", { className: "percent" }), el("span", { className: "time" }, Core.formatTime(session.seconds))),
      el("button", { type: "button", className: "btn", onclick: () => finish(m.id) }, t().finish));
    return box;
  }

  async function finish(id) {
    session.running = false;
    session.marking = false;
    const before = Store.records()[id] || {};
    save(id, { date: before.date || Core.dateKey(new Date()), seconds: session.seconds, lang });
    await draw();
    document.getElementById("quiz").scrollIntoView();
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
        const p = body.children[q.paragraph];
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
        save(s.id, { score: score(), total });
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

  function me() {
    const recs = Store.records();
    const done = INDEX.filter((m) => isDone(m.id)).sort((a, b) => recs[b.id].date.localeCompare(recs[a.id].date));
    const dates = Object.values(recs).map((r) => r.date).filter(Boolean);
    const quizzes = Object.values(recs).filter((r) => r.total);
    const sum = (k) => quizzes.reduce((n, r) => n + r[k], 0);
    const stat = (label, value) => el("div", {}, el("strong", {}, String(value)), el("span", { className: "meta" }, label));
    const line = (m) => {
      const r = recs[m.id];
      const parts = [r.date, Core.formatTime(r.seconds), r.lang.toUpperCase(), r.total ? t().score(r.score, r.total) : null];
      return el("li", {}, el("a", { href: "#/read/" + m.id }, el("strong", {}, m.title[lang]),
        el("span", { className: "meta" }, parts.filter(Boolean).join(" · "))));
    };
    const uid = Store.userId();
    return [
      el("h1", {}, uid ? t().hello(uid) : t().me),
      el("div", { className: "stats" },
        stat(t().streak, Core.streak(dates, new Date())),
        stat(t().count, done.length),
        stat(t().accuracy, quizzes.length ? Math.round((sum("score") / sum("total")) * 100) + "%" : "–")),
      el("section", {}, el("h2", {}, t().history),
        done.length ? el("ul", { className: "list" }, ...done.map(line)) : el("p", {}, t().historyEmpty)),
      el("section", {}, account(uid))
    ];
  }

  function account(uid) {
    const status = Store.status();
    if (status === "local") return el("p", { className: "account" }, t().noLogin);
    if (status === "loading") return el("p", { className: "account" }, t().loading);
    if (status === "error") return el("p", { className: "account error" }, t().loadError);
    if (uid) return el("button", { type: "button", className: "btn quiet", onclick: () => Store.signOut() }, t().signOut);

    const id = el("input", { name: "username", autocomplete: "username", autocapitalize: "none", spellcheck: false });
    const pw = el("input", { name: "password", type: "password", autocomplete: "current-password" });
    const error = el("p", { className: "error", role: "alert" });
    const go = async (action) => {
      const E = t().errors;
      if (!/^[a-z0-9_]{3,20}$/.test(id.value)) { error.textContent = E.badId; return; }
      if (pw.value.length < 8) { error.textContent = E.badPw; return; }
      error.textContent = "";
      try {
        await action(id.value, pw.value);
      } catch (e) {
        console.error(e);
        error.textContent = E[e.code] || E.other;
      }
    };
    return el("form", { className: "account", onsubmit: (e) => { e.preventDefault(); go(Store.signIn); } },
      el("p", {}, t().localNote),
      el("label", {}, t().id, id), el("label", {}, t().pw, pw), error,
      el("div", { className: "row" },
        el("button", { type: "submit", className: "btn" }, t().signIn),
        el("button", { type: "button", className: "btn quiet", onclick: () => go(Store.signUp) }, t().signUp)),
      el("p", { className: "meta" }, t().pwNote));
  }

  async function draw() {
    const mine = ++drawId;
    const [page, id] = route();
    document.documentElement.lang = lang;
    document.title = t().name;
    if (page !== "read") session = null;
    let nodes;
    try {
      nodes = page === "read" ? await read(id) : page === "words" ? await words() : page === "me" ? me() : home();
    } catch (e) {
      console.error(e);
      nodes = [el("p", {}, t().articleError)];
    }
    if (mine !== drawId) return; // 그리는 사이 다른 화면으로 옮겨 감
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
    const label = main.querySelector(".dock .percent");
    if (label) label.textContent = t().progress + " " + done;
  }

  setInterval(() => {
    if (!session || !session.running || document.hidden) return;
    session.seconds++;
    const time = main.querySelector(".dock .time");
    if (time) time.textContent = Core.formatTime(session.seconds);
  }, 1000);

  addEventListener("scroll", updateProgress, { passive: true });
  addEventListener("hashchange", async () => { await draw(); scrollTo(0, 0); });
  Store.onChange(draw);
  Store.start();
  draw();
})();
