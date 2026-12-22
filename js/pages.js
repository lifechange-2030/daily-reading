// 내 기록(통계·달력·기록함), 독해 대결, 로그인·가입 화면. app.js가 도구를 넘겨주면 화면 조각을 돌려준다
window.makePages = function ({ el, icon, t, getLang, save, draw, isDone, loadArticle, toast, summaryNow }) {
  const INDEX = window.ARTICLE_INDEX;
  const today = () => Core.dateKey(new Date());
  let month = today().slice(0, 7); // 내 기록에서 보는 달
  let day = today(); // 달력에서 고른 날
  let metric = "seconds"; // 막대그래프: seconds | chars
  let period = "today"; // 대결 기간: today | week | month
  let mode = "signIn"; // signIn | signUp
  let typed = ""; // 로그인과 가입을 오갈 때 아이디를 남긴다

  const num = (n) => n.toLocaleString(getLang());
  const duration = (sec) => t().duration(Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec);
  const dateText = (d, opt) => new Date(d + "T12:00:00").toLocaleDateString(getLang(), opt);
  const tabs = (values, now, label, pick) => el("div", { className: "tabs" }, ...values.map((v) =>
    el("button", { type: "button", "aria-pressed": String(v === now), onclick: () => { pick(v); draw(); } }, label(v))));
  const title = (id) => (INDEX.find((m) => m.id === id) || { title: {} }).title[getLang()];

  /* ---------- 로그인·가입 ---------- */
  function account() {
    const status = Store.status();
    if (status === "local") return el("p", { className: "account" }, t().noLogin);
    if (status === "loading") return el("p", { className: "account" }, t().loading);
    if (status === "error") return el("p", { className: "account error" }, t().loadError);
    if (Store.userId()) return el("button", { type: "button", className: "btn quiet", onclick: () => Store.signOut() }, t().signOut);

    const joining = mode === "signUp";
    const id = el("input", { name: "username", autocomplete: "username", autocapitalize: "none", spellcheck: false, value: typed, oninput: () => { typed = id.value; } });
    const pw = el("input", { name: "password", type: "password", autocomplete: joining ? "new-password" : "current-password" });
    const show = el("input", { type: "checkbox", onchange: () => { pw.type = show.checked ? "text" : "password"; } });
    const error = el("p", { className: "error", role: "alert" });
    const button = el("button", { type: "submit", className: "btn" }, joining ? t().signUp : t().signIn);
    const submit = async (e) => {
      e.preventDefault();
      const E = t().errors;
      const name = Core.cleanId(id.value);
      const problem = Core.idProblem(name) || (pw.value.length < 8 ? "badPw" : null);
      error.textContent = problem ? E[problem] : "";
      if (problem) return;
      button.disabled = true;
      try {
        await (joining ? Store.signUp : Store.signIn)(name, pw.value);
        typed = "";
      } catch (err) {
        console.error(err);
        error.textContent = E[err.code] || `${E.other} (${err.code || err.name})`;
        button.disabled = false;
      }
    };
    return el("div", { className: "account" },
      tabs(["signIn", "signUp"], mode, (v) => t()[v], (v) => { mode = v; }),
      el("form", { onsubmit: submit },
        el("p", {}, joining ? t().signUpNote : t().localNote),
        el("label", {}, t().id, id, joining ? el("small", { className: "meta" }, t().idHint) : null),
        el("label", {}, t().pw, pw, joining ? el("small", { className: "meta" }, t().pwHint) : null),
        el("label", { className: "check" }, show, t().showPw),
        error, button,
        joining ? el("p", { className: "meta" }, t().pwNote) : null));
  }

  /* ---------- 내 기록 ---------- */
  function me() {
    const recs = Store.records();
    const days = Core.daily(recs, INDEX);
    const now = today();
    const done = INDEX.filter((m) => isDone(m.id));
    const quizzes = INDEX.map((m) => recs[m.id]).filter((r) => r && r.total);
    const sum = (list, k) => list.reduce((n, r) => n + r[k], 0);
    const uid = Store.userId();
    const lang = getLang();

    const block = (label, x) => el("div", {}, el("span", { className: "meta" }, label),
      el("strong", {}, num(x.chars), el("small", {}, t().charUnit)), el("span", {}, duration(x.seconds)));
    const stat = (label, value) => el("div", {}, el("strong", {}, String(value)), el("span", { className: "meta" }, label));

    // 읽는 속도: 지금 화면 언어로 끝까지 읽은 글만, 1분 안 된 기록은 뺀다
    const timed = done.filter((m) => recs[m.id].lang === lang && recs[m.id].seconds >= 60);
    const speed = timed.length ? num(Math.round(timed.reduce((n, m) => n + m.size[lang], 0) / sum(timed.map((m) => recs[m.id]), "seconds") * 60)) : "–";

    const savedTexts = INDEX.filter((m) => (recs[m.id] || {}).saved);
    return [
      el("h1", {}, uid ? t().hello(uid) : t().me),
      uid ? null : account(),
      el("section", {}, el("h2", {}, t().myReading),
        el("div", { className: "stats totals" },
          block(t().todayShort, Core.total(days, now, now)),
          block(dateText(month + "-01", { month: "long" }), Core.total(days, month + "-01", month + "-31")),
          block(t().allTime, Core.total(days))),
        el("div", { className: "stats four" },
          stat(t().streak, Core.streak(done.map((m) => recs[m.id].date), new Date())),
          stat(t().count, done.length),
          stat(t().accuracy, quizzes.length ? Math.round((sum(quizzes, "score") / sum(quizzes, "total")) * 100) + "%" : "–"),
          stat(t().speed, speed)),
        el("p", { className: "meta" }, t().charNote)),
      el("section", {}, ...chart(days)),
      el("section", {}, ...calendar(days, recs)),
      el("section", {}, el("a", { className: "row-link", href: "#/notebook" },
        el("span", {}, el("strong", {}, t().notebook), el("span", { className: "meta" }, t().notebookNote)), icon("arrow"))),
      el("section", {}, el("h2", {}, t().savedTexts(savedTexts.length)),
        savedTexts.length ? el("ul", { className: "list" }, ...savedTexts.map((m) => line(m, recs))) : el("p", {}, t().savedEmpty)),
      uid ? el("section", {}, account()) : null
    ];
  }

  function line(m, recs) {
    const r = recs[m.id] || {};
    const parts = r.date ? [r.date, Core.formatTime(r.seconds), r.lang.toUpperCase(), r.total ? t().score(r.score, r.total) : null] : [m.field[getLang()]];
    return el("li", {}, el("a", { href: "#/read/" + m.id }, el("strong", {}, m.title[getLang()]),
      el("span", { className: "meta" }, parts.filter(Boolean).join(" · "))));
  }

  const monthDays = () => {
    const [y, m] = month.split("-").map(Number);
    return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  };

  function chart(days) {
    const list = monthDays();
    const value = (d) => (days[d] || {})[metric] || 0;
    const text = (n) => (metric === "seconds" ? duration(n) : num(n) + t().charUnit);
    const top = Math.max(...list.map(value));
    return [
      el("div", { className: "head" }, el("h2", {}, t().dailyChart), top ? el("span", { className: "meta" }, t().best(text(top))) : null),
      tabs(["seconds", "chars"], metric, (v) => t().metrics[v], (v) => { metric = v; }),
      el("div", { className: "bars" }, ...list.map((d) => el("button", {
        type: "button", title: `${d} · ${text(value(d))}`, "aria-label": `${d} ${text(value(d))}`, "aria-pressed": String(d === day), onclick: () => { day = d; draw(); }
      }, el("i", { style: `height: ${top ? Math.max(value(d) ? 4 : 0, Math.round(value(d) / top * 100)) : 0}%` })))),
      el("div", { className: "axis meta" }, ...[0, 14, list.length - 1].map((i) => el("span", {}, dateText(list[i], { month: "numeric", day: "numeric" }))))
    ];
  }

  function calendar(days, recs) {
    const list = monthDays();
    const first = getLang() === "de" ? 1 : 0; // 독일어 달력은 월요일에 시작한다
    const gap = (new Date(list[0] + "T12:00:00").getDay() - first + 7) % 7;
    const move = (n) => () => {
      const [y, m] = month.split("-").map(Number);
      month = Core.dateKey(new Date(y, m - 1 + n, 1)).slice(0, 7);
      day = month === today().slice(0, 7) ? today() : month + "-01";
      draw();
    };
    const picked = days[day] || { seconds: 0, chars: 0, texts: [] };
    return [
      el("div", { className: "head month" },
        el("button", { type: "button", className: "round", "aria-label": t().prevMonth, onclick: move(-1) }, icon("back")),
        el("h2", {}, dateText(list[0], { year: "numeric", month: "long" })),
        el("button", { type: "button", className: "round next", "aria-label": t().nextMonth, disabled: month >= today().slice(0, 7), onclick: move(1) }, icon("back"))),
      el("div", { className: "calendar" },
        ...Array.from({ length: 7 }, (_, i) => el("span", { className: "meta" }, dateText(`2023-01-0${i + 1 + first}`, { weekday: "short" }))),
        ...list.map((d, i) => {
          const x = days[d];
          return el("button", {
            type: "button", className: (x && x.texts.length ? "read-day" : x && x.seconds ? "some" : "") + (d === today() ? " today" : ""),
            style: i ? "" : `grid-column: ${gap + 1}`, "aria-pressed": String(d === day), "aria-label": d + (x ? " " + duration(x.seconds) : ""), onclick: () => { day = d; draw(); }
          }, String(i + 1));
        })),
      el("h3", {}, dateText(day, { month: "long", day: "numeric", weekday: "short" })),
      picked.seconds || picked.texts.length
        ? el("p", { className: "meta" }, `${duration(picked.seconds)} · ${num(picked.chars)}${t().charUnit}`) : el("p", { className: "meta" }, t().dayEmpty),
      picked.texts.length ? el("ul", { className: "list" }, ...picked.texts.map((id) => line(INDEX.find((m) => m.id === id), recs))) : null
    ];
  }

  /* ---------- 읽은 글 기록함: 형광펜과 내 생각 ---------- */
  function noteBox(id) {
    const now = (Store.records()[id] || {}).note || "";
    const area = el("textarea", { rows: 4, maxLength: 4000, value: now, placeholder: t().noteHint, "aria-label": t().note });
    const button = el("button", { type: "button", className: "btn quiet", onclick: () => { save(id, { note: area.value.trim() }); toast(t().noteSaved); } }, t().noteSave);
    return el("div", { className: "note" }, area, button);
  }

  async function notebook() {
    const recs = Store.records();
    const has = (r) => r && (r.date || r.note || (r.marks || []).length);
    const list = INDEX.filter((m) => has(recs[m.id])).sort((a, b) => (recs[b.id].date || "9").localeCompare(recs[a.id].date || "9"));
    const texts = await Promise.all(list.map((m) => loadArticle(m.id)));
    return [
      el("a", { className: "meta", href: "#/me" }, "← " + t().me),
      el("h1", {}, t().notebook),
      list.length ? null : el("p", {}, t().historyEmpty),
      ...list.map((m, i) => {
        const body = texts[i].body[getLang()];
        // 일부만 칠한 곳은 칠한 언어 그대로 보여 준다
        const marks = (recs[m.id].marks || []).map(Core.parseMark).sort((a, b) => a.paragraph - b.paragraph || (a.start || 0) - (b.start || 0))
          .map((k) => (k.lang ? { lang: k.lang, text: (texts[i].body[k.lang][k.paragraph] || "").slice(k.start, k.end) } : { text: body[k.paragraph] })).filter((k) => k.text);
        return el("details", { className: "entry" },
          el("summary", {}, el("strong", {}, m.title[getLang()]),
            el("span", { className: "meta" }, [recs[m.id].date, t().markCount(marks.length), recs[m.id].note ? t().note : null].filter(Boolean).join(" · "))),
          ...marks.map((k) => el("blockquote", { lang: k.lang || getLang() }, k.text)),
          noteBox(m.id),
          el("a", { className: "link", href: "#/read/" + m.id }, t().openText));
      })
    ];
  }

  /* ---------- 독해 대결 ---------- */
  async function duel(invited) {
    const head = [el("h1", {}, t().duel), el("p", {}, t().duelNote)];
    if (Store.status() === "loading") return [...head, account()];
    if (!Store.userId()) return [...head, el("section", {}, el("p", {}, invited ? t().invitedSignIn : t().duelSignIn)), account()];

    const act = (work) => async () => {
      try { await work(); } catch (e) { console.error(e); toast(t().duelError); }
      draw();
    };
    const join = (code) => act(async () => {
      if (await Store.joinRoom(code, summaryNow())) location.hash = "#/duel";
      else toast(t().noRoom);
    });
    const now = Store.roomCode();
    if (invited && invited !== now) {
      return [...head, el("section", { className: "panel" }, el("p", {}, now ? t().switchRoom : t().invitedJoin),
        el("button", { type: "button", className: "btn", onclick: join(invited) }, t().join))];
    }
    if (!now) {
      const code = el("input", { "aria-label": t().code, placeholder: t().code, autocapitalize: "none", autocomplete: "off", spellcheck: false });
      return [...head,
        el("section", { className: "panel" }, el("h2", {}, t().makeRoom), el("p", {}, t().makeRoomNote),
          el("button", { type: "button", className: "btn", onclick: act(() => Store.createRoom(summaryNow())) }, t().makeRoom)),
        el("section", { className: "panel" }, el("h2", {}, t().haveCode),
          el("form", { className: "row", onsubmit: (e) => {
            e.preventDefault();
            const c = code.value.trim().toLowerCase().split("/").pop(); // 초대 주소를 통째로 붙여도 된다
            if (/^[a-z0-9]{10}$/.test(c)) join(c)(); else toast(t().noRoom);
          } }, code, el("button", { type: "submit", className: "btn quiet" }, t().join)))];
    }

    await Store.share(summaryNow());
    const members = await Store.members();
    return [...head, ...board(members), ...race(members), room(now, act)];
  }

  function board(members) {
    const now = new Date();
    const from = { today: today(), week: Core.daysAgo(now, 6), month: Core.daysAgo(now, 29) };
    const add = (m, start) => Object.entries(m.days).filter(([d]) => d >= start && d <= today())
      .reduce((x, [, v]) => ({ s: x.s + v.s, c: x.c + v.c, n: x.n + v.n }), { s: 0, c: 0, n: 0 });
    const rows = members.map((m) => ({ m, ...add(m, from[period]) })).sort((a, b) => b.s - a.s || b.c - a.c);
    const top = Math.max(1, rows[0].s);
    const week = Array.from({ length: 7 }, (_, i) => Core.daysAgo(now, i));
    const name = (m) => el("span", {}, m.name, m.mine ? el("small", { className: "chip me" }, t().mine) : null);
    return [
      el("section", {},
        tabs(["today", "week", "month"], period, (v) => t().periods[v], (v) => { period = v; }),
        el("ol", { className: "board" }, ...rows.map((r, i) => el("li", { className: r.m.mine ? "mine" : "" },
          el("b", {}, r.s ? String(i + 1) : "–"),
          el("div", {}, el("strong", {}, name(r.m)), el("span", { className: "meta" }, `${num(r.c)}${t().charUnit} · ${t().textCount(r.n)}`),
            el("i", { style: `width: ${Math.round(r.s / top * 100)}%` })),
          el("strong", {}, duration(r.s))))),
        members.length < 2 ? el("p", {}, t().alone) : null),
      el("section", {}, el("h2", {}, t().byDay), el("div", { className: "scroll" }, el("table", {},
        el("thead", {}, el("tr", {}, el("th", {}), ...members.map((m) => el("th", {}, name(m))))),
        el("tbody", {}, ...week.map((d) => {
          const v = members.map((m) => (m.days[d] || { s: 0 }).s);
          const best = Math.max(...v);
          return el("tr", {}, el("th", {}, dateText(d, { month: "numeric", day: "numeric", weekday: "short" })),
            ...v.map((s) => el("td", { className: members.length > 1 && s && s === best ? "win" : "" }, s ? duration(s) : "–")));
        })))))
    ];
  }

  // 같은 글을 두 사람 넘게 읽었으면 첫 풀이 점수로 겨루고, 점수가 같으면 정해진 승자는 없다
  function race(members) {
    const ids = INDEX.map((m) => m.id).filter((id) => members.filter((m) => m.texts[id]).length > 1);
    const next = INDEX.find((m) => !isDone(m.id));
    return [el("section", {}, el("h2", {}, t().sameText), el("p", { className: "meta" }, t().sameTextNote),
      ...ids.slice(0, 20).map((id) => {
        const rows = members.filter((m) => m.texts[id]).map((m) => ({ m, x: m.texts[id] })).sort((a, b) => b.x.p - a.x.p);
        const best = rows[0].x.t && rows[0].x.p > rows[1].x.p;
        return el("div", { className: "match" }, el("a", { href: "#/read/" + id }, title(id)),
          ...rows.map((r, i) => el("p", { className: best && !i ? "win" : "" }, el("span", {}, r.m.name),
            el("span", {}, r.x.t ? t().score(r.x.p, r.x.t) : t().noQuiz), el("span", { className: "meta" }, `${Core.formatTime(r.x.s)} · ${r.x.l.toUpperCase()}`))));
      }),
      ids.length ? null : el("p", {}, t().noSameText),
      next ? el("a", { className: "link", href: "#/read/" + next.id }, t().tryThis(next.title[getLang()])) : null)];
  }

  function room(code, act) {
    const url = location.href.split("#")[0] + "#/duel/" + code;
    const invite = async () => {
      try {
        if (navigator.share) await navigator.share({ title: t().name, url });
        else { await navigator.clipboard.writeText(url); toast(t().copied); }
      } catch (e) { if (e.name !== "AbortError") toast(url); }
    };
    return el("section", { className: "panel" }, el("h2", {}, t().inviteFriend), el("p", {}, t().codeNote),
      el("p", { className: "code" }, code),
      el("div", { className: "row" }, el("button", { type: "button", className: "btn", onclick: invite }, t().sendInvite),
        el("button", { type: "button", className: "btn quiet", onclick: () => { if (confirm(t().leaveAsk)) act(Store.leaveRoom)(); } }, t().leave)));
  }

  return { me, notebook, duel, noteBox };
};
