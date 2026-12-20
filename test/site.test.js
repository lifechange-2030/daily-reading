// 글 데이터의 3개 언어 짝맞춤과 계산 함수를 확인하는 시험 (node --test)
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const ctx = { window: {} };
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
    if (a.summary) {
      for (const l of LANGS) {
        assert.equal(a.summary.gist[l].length, a.summary.gist.en.length, `${l} 한눈에 보기`);
        for (const p of a.summary.parts) assert.ok(p[l].h && p[l].p, `${l} 요약 ${p.at}`);
      }
      a.summary.parts.forEach((p, i, all) => assert.ok(i === 0 || p.at > all[i - 1].at, "요약 시각 순서"));
    }
    const ko = a.body.ko.join("").length;
    assert.ok(ko >= meta.minutes * 500 && ko <= meta.minutes * 1150, `${meta.minutes}분 글인데 한국어 ${ko}자`);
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

test("시간 표시", () => assert.equal(Core.formatTime(185), "03:05"));

test("홈 화면 아이콘", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
  const width = (f) => fs.readFileSync(path.join(root, f)).readUInt32BE(16);
  assert.equal(m.short_name, "Daily Reading");
  for (const i of m.icons) assert.equal(width(i.src), parseInt(i.sizes), i.src);
  assert.equal(width("icons/apple-touch-icon.png"), 180);
});
