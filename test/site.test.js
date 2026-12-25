// 글 데이터의 3개 언어 짝맞춤과 계산 함수를 확인하는 시험 (node --test)
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const ctx = { window: {}, TextEncoder, TextDecoder };
vm.createContext(ctx);
const run = (f) => vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx);
run("js/core.js");
run("articles/index.js");
const { Core } = ctx;
const LANGS = ["ko", "en", "de"];

for (const meta of ctx.window.ARTICLE_INDEX) {
  test(meta.id, () => {
    run(`articles/${meta.id}.js`);
    assert.ok(fs.existsSync(path.join(root, `articles/${meta.id}.svg`)), "표지 그림");
    const a = ctx.window.ARTICLES[meta.id];
    for (const l of LANGS) {
      assert.ok(meta.title[l] && meta.field[l], `${l} 제목·분야`);
      assert.equal(a.body[l].length, a.body.en.length, `${l} 문단 수`);
      a.body[l].forEach((p, i) => assert.equal(p.startsWith("## "), a.body.en[i].startsWith("## "), `${l} 소제목 위치 ${i}`));
      for (const q of a.quiz) {
        assert.ok(!a.body[l][q.paragraph].startsWith("## "), "근거가 소제목을 가리킴");
        assert.ok(q[l].q && q[l].why, `${l} 퀴즈`);
        assert.equal(q[l].choices.length, 4);
        assert.ok(q.answer >= 0 && q.answer < 4 && q.paragraph < a.body.en.length);
      }
    }
    // 본문 중간 그림. 2026-12-26부터 만드는 글에는 2개 이상 있어야 한다
    if (meta.date >= "2026-12-26") assert.ok((a.figures || []).length >= 2, "본문 그림 2개 이상");
    const figures = [...(a.figures || []).map((f) => [f, a.body.en]), ...((a.opinion || {}).figures || []).map((f) => [f, a.opinion.en])];
    for (const [f, text] of figures) {
      assert.ok(text[f.after] && !text[f.after].startsWith("## "), "그림은 문단 뒤에 온다: " + f.after);
      assert.match(f.svg, /^<svg viewBox="0 0 320 \d+">.*<\/svg>$/);
      assert.ok(!/<script|<image|href|\son/.test(f.svg), "그림에는 도형과 글자만 쓴다");
      const used = new Set([...f.svg.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1])));
      for (const l of LANGS) {
        assert.ok(f[l].title && f[l].caption, `${l} 그림 제목·설명`);
        assert.equal(f[l].labels.length, used.size, `${l} 그림 낱말 수: ${f[l].title}`);
        f[l].labels.forEach((x, i) => assert.ok(x && used.has(i), `${l} 그림 낱말 ${i}`));
      }
    }
    if (a.summary) {
      for (const l of LANGS) {
        assert.equal(a.summary.gist[l].length, a.summary.gist.en.length, `${l} 한눈에 보기`);
        for (const p of a.summary.parts) assert.ok(p[l].h && p[l].p, `${l} 요약 ${p.at}`);
      }
      a.summary.parts.forEach((p, i, all) => assert.ok(i === 0 || p.at > all[i - 1].at, "요약 시각 순서"));
    }
    // 본문은 영상 내용만, Claude의 의견은 opinion에 따로 둔다. 2026-12-26부터 만드는 유튜브 글에는 있어야 한다
    if (meta.video && meta.date >= "2026-12-26") assert.ok(a.opinion, "의견 따로 두기");
    if (a.opinion) {
      for (const l of LANGS) {
        assert.equal(a.opinion[l].length, a.opinion.en.length, `${l} 의견 문단 수`);
        a.opinion[l].forEach((p, i) => assert.equal(p.startsWith("## "), a.opinion.en[i].startsWith("## "), `${l} 의견 소제목 위치 ${i}`));
      }
    }
    // 2026-12-24부터 만드는 유튜브 글에는 사실 확인이 있어야 한다
    if (meta.video && meta.date >= "2026-12-24") assert.ok(a.facts && a.facts.length >= 5, "사실 확인 5개 이상");
    for (const f of a.facts || []) {
      assert.ok(["true", "false", "disputed"].includes(f.verdict), "판정: " + f.verdict);
      for (const l of LANGS) assert.ok(f[l].claim && f[l].why, `${l} 사실 확인`);
      assert.ok(f.links.length >= 1, "근거 링크: " + f.ko.claim);
      for (const x of f.links) assert.ok(x.title && /^https?:\/\//.test(x.url), "근거 링크: " + f.ko.claim);
    }
    const count = (l) => a.body[l].join(" ").split(/\s+/).length;
    assert.deepEqual({ ...meta.size }, { ko: a.body.ko.join("").length, en: count("en"), de: count("de") }, "목록의 size");
    assert.equal(a.quiz.length, 5, "퀴즈 수");
    assert.ok(a.words.length <= 50, "아는 단어 기록은 글마다 50개까지(firestore.rules)");
    assert.equal(new Set(a.words.map((w) => w.term)).size, a.words.length, "같은 글에 같은 단어");
    for (const w of a.words) {
      assert.ok(w.term && w.de && w.ko && w.en, w.term);
      assert.ok(Core.sentenceWith(a.body.en, w.inText), `본문에 없음: ${w.inText}`);
    }
    assert.match(a.source.url, /^https:\/\//);
    if (a.source.url.includes("youtube.com")) assert.equal(meta.video, new URL(a.source.url).searchParams.get("v"), "썸네일 영상 번호");
    if (meta.video) assert.equal(meta.published, a.source.date, "유튜브 공개 날짜");
  });
}

test("연속 읽은 날", () => {
  const today = new Date(2026, 0, 2, 9);
  assert.equal(Core.streak([], today), 0);
  assert.equal(Core.streak(["2026-01-02", "2026-01-01", "2025-12-31"], today), 3);
  assert.equal(Core.streak(["2026-01-01", "2025-12-31"], today), 2);
  assert.equal(Core.streak(["2025-12-31"], today), 0);
});

test("예상 읽기 시간", () => {
  assert.equal(Core.minutes({ ko: 16397 }, "ko"), 15);
  assert.equal(Core.minutes({ en: 40 }, "en"), 1);
});

test("날짜별 기록과 친구에게 보일 요약", () => {
  const index = [{ id: "a", size: { ko: 1000 } }, { id: "b", size: { ko: 500 } }, { id: "c", size: { ko: 9 } }];
  const records = {
    a: { date: "2026-01-01", seconds: 60, lang: "ko", score: 4, total: 5, marks: [1], note: "비밀" },
    b: { date: "2026-01-02", seconds: 30, lang: "en" },
    c: { marks: [2], note: "안 읽음" },
    "day-2026-01-02": { seconds: 100 }, "words-a": { marks: ["x"] }, room: { code: "abc" }
  };
  const days = Core.daily(records, index);
  assert.equal(days["2026-01-01"].seconds, 60); // 날짜별 시간이 없던 때는 글의 시간을 쓴다
  assert.equal(days["2026-01-02"].seconds, 100);
  assert.deepEqual({ ...Core.total(days) }, { seconds: 160, chars: 1500, texts: 2 });
  assert.deepEqual({ ...Core.total(days, "2026-01-02", "2026-01-02") }, { seconds: 100, chars: 500, texts: 1 });
  const out = Core.shared(records, index, new Date(2026, 0, 31));
  assert.deepEqual(Object.keys(out.days).sort(), ["2026-01-01", "2026-01-02"]);
  assert.deepEqual(Object.keys(Core.shared(records, index, new Date(2026, 1, 1)).days), ["2026-01-02"]);
  assert.deepEqual(Object.keys(out.texts), ["b", "a"]);
  assert.ok(!/비밀|marks|note|code/.test(JSON.stringify(out)));
});

test("형광펜", () => {
  let m = Core.addMark([], "ko", 3, 10, 20);
  assert.deepEqual([...m], ["ko:3:10-20"]);
  m = Core.addMark(m, "ko", 3, 15, 30); // 겹치면 합친다
  assert.deepEqual([...m], ["ko:3:10-30"]);
  m = Core.addMark(Core.addMark(m, "ko", 3, 40, 50), "en", 3, 0, 5);
  assert.equal(m.length, 3);
  assert.deepEqual([...Core.markRanges(m, "ko", 3, 99)].map((r) => [r.start, r.end]), [[10, 30], [40, 50]]);
  assert.deepEqual([...Core.markRanges([3, "ko:4:1-2"], "de", 3, 99)].map((r) => [r.start, r.end]), [[0, 99]]); // 예전 문단 전체 기록
  assert.equal(Core.markRanges(m, "de", 3, 99).length, 0);
  assert.deepEqual([...Core.addMark([3], "ko", 3, 1, 2)], [3]);
});

test("아이디", () => {
  assert.equal(Core.cleanId(" Minsu "), "minsu");
  for (const id of ["minsu", "민수", "kim.minsu", "a_1", "jörg", "가나다라마바사아자차"]) {
    assert.equal(Core.idProblem(id), null, id);
    assert.equal(Core.emailToId(Core.idToEmail(id)), id);
    assert.match(Core.idToEmail(id), /^[a-z0-9_.]{2,64}@reader\.example$/);
  }
  assert.equal(Core.idToEmail("dukduk"), "dukduk@reader.example"); // 이미 가입한 아이디의 주소는 그대로다
  assert.equal(Core.idProblem("a@b.c"), "idIsEmail");
  assert.equal(Core.idProblem("a b"), "idSpace");
  for (const id of ["a", "가나다라마바사아자차카", "a!b", "x".repeat(21)]) assert.equal(Core.idProblem(id), "badId", id);
});

test("화면 문구 3개 언어", () => {
  run("js/i18n.js");
  const keys = (o) => Object.keys(o).sort();
  for (const l of ["en", "de"]) {
    assert.deepEqual(keys(ctx.window.UI[l]), keys(ctx.window.UI.ko));
    assert.deepEqual(keys(ctx.window.UI[l].errors), keys(ctx.window.UI.ko.errors));
  }
});

test("시간 표시", () => assert.equal(Core.formatTime(185), "03:05"));

test("홈 화면 아이콘", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
  const width = (f) => fs.readFileSync(path.join(root, f)).readUInt32BE(16);
  assert.equal(m.short_name, "Daily Reading");
  for (const i of m.icons) assert.equal(width(i.src), parseInt(i.sizes), i.src);
  assert.equal(width("icons/apple-touch-icon.png"), 180);
});

// 업데이트 직후 브라우저가 옛 파일과 새 파일을 섞어 쓰지 않도록 주소에 내용으로 만든 버전을 붙인다
test("화면 파일의 버전", () => {
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8").replace(/\r/g, "");
  const files = ["style.css", ...fs.readdirSync(path.join(root, "js")).sort().map((f) => "js/" + f)];
  const v = require("node:crypto").createHash("sha1").update(files.map(read).join("")).digest("hex").slice(0, 8);
  const html = read("index.html");
  for (const f of files) assert.ok(html.includes(`"${f}?v=${v}"`), `index.html의 버전을 ?v=${v}로 바꾼다 (${f})`);
});
