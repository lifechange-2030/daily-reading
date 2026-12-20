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
  const metaLine = (m) => `${m.field[lang]} · ${m.date}${isDone(m.id) ? " · " + t().done : ""}`;

  function drawTop() {
    const here = route()[0] || "home";
    const link = (key, href) => {
      const a = el("a", { href }, t()[key]);
      if (here === key || (key === "home" && here === "read")) a.setAttribute("aria-current", "page");
      return a;
    };
    document.getElementById("top").replaceChildren(el("div", { className: "bar" },
      el("a", { className: "brand", href: "#/" }, t().name),
      el("nav", {}, link("home", "#/"), link("words", "#/words"), link("me", "#/me")),
      el("div", { className: "langs", role: "group", "aria-label": t().langLabel },
        ...LANGS.map((l) => el("button", {
          type: "button", "aria-pressed": String(l === lang), onclick: () => setLang(l)
        }, l.toUpperCase())))
    ));
  }

  function setLang(l) {
    lang = l;
    localStorage.setItem(LANG_KEY, l);
    draw();
  }

  function home() {
    const [first, ...rest] = INDEX;
    const item = (m) => el("li", {}, el("a", { href: "#/read/" + m.id },
      el("strong", {}, m.title[lang]), el("span", { className: "meta" }, metaLine(m))));
    return [
      el("section", { className: "lead" },
        el("p", { className: "meta" }, `${t().today} · ${metaLine(first)}`),
        el("h1", {}, first.title[lang]),
        el("a", { className: "btn", href: "#/read/" + first.id }, t().start)),
      rest.length ? el("section", {}, el("h2", {}, t().archive), el("ul", { className: "list" }, ...rest.map(item))) : null
    ];
  }

  function wordList(a) {
    const row = (w) => {
      const pair = (code, text) => el("dd", {}, el("span", { className: "tag" }, code), el("span", { lang: code.toLowerCase() }, text));
      return el("div", { className: "word" },
        el("dt", { lang: "en" }, w.term),
        ...(lang === "en" ? [el("dd", {}, w.en)] : [pair("DE", w.de), pair("KO", w.ko)]),
        el("dd", { className: "ex", lang: "en" }, Core.sentenceWith(a.body.en, w.inText)));
    };
    return el("dl", { className: "words" }, ...a.words.map(row));
  }

  async function words() {
    const all = await Promise.all(INDEX.map((m) => loadArticle(m.id)));
    return [el("h1", {}, t().words), ...INDEX.map((m, i) => el("section", {},
      el("h2", {}, el("a", { href: "#/read/" + m.id }, m.title[lang])), wordList(all[i])))];
  }

  async function read(id) {
    const m = INDEX.find((x) => x.id === id);
    if (!m) throw new Error("없는 글: " + id);
    const a = await loadArticle(id);
    if (!session || session.id !== id) session = { id, seconds: 0, running: true, marking: false, picks: [], checked: false };
    const s = session;

    const body = el("div", { className: "body" + (s.marking ? " marking" : "") }, ...a.body[lang].map((text, i) => {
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
      el("p", { className: "meta" }, metaLine(m)),
      el("h1", {}, m.title[lang]),
      el("div", { className: "tools" },
        el("button", { type: "button", "aria-pressed": String(s.marking), onclick: () => { s.marking = !s.marking; draw(); } }, t().mark),
        s.marking ? el("span", { className: "meta" }, t().markHint) : null),
      body,
      el("p", { className: "source" }, t().source + ": ",
        el("a", { href: a.source.url, target: "_blank", rel: "noopener" }, a.source.title),
        ` · ${a.source.publisher} · ${a.source.date}. ${t().sourceNote}`),
      s.running ? dock(m) : null,
      s.running ? null : quiz(a, body),
      el("section", {}, el("h2", {}, t().wordsIn), wordList(a)))];
  }

  function dock(m) {
    return el("div", { className: "dock" },
      el("span", { className: "time" }, Core.formatTime(session.seconds)),
      el("progress", { max: 1, value: 0, "aria-label": m.title[lang] }),
      el("button", { type: "button", className: "btn", onclick: () => finish(m.id) }, t().finish));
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
        ...a.quiz.flatMap((q, i) => (s.checked ? [question(q, i), why(q)] : [question(q, i)])),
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
        stat(t().count, dates.length),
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
    drawTop();
    if (page !== "read") session = null;
    let nodes;
    try {
      nodes = page === "read" ? await read(id) : page === "words" ? await words() : page === "me" ? me() : home();
    } catch (e) {
      console.error(e);
      nodes = [el("p", {}, t().articleError)];
    }
    if (mine !== drawId) return; // 그리는 사이 다른 화면으로 옮겨 감
    main.replaceChildren(...nodes.filter(Boolean));
    updateProgress();
  }

  function updateProgress() {
    const bar = main.querySelector(".dock progress");
    if (!bar) return;
    const r = main.querySelector(".body").getBoundingClientRect();
    bar.value = Math.min(1, Math.max(0, (innerHeight - r.top) / r.height));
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
