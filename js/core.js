// 화면과 무관한 계산(날짜, 읽기 시간, 통계, 친구와 나눌 기록, 아이디) 모음
(function () {
  function dateKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // 오늘 또는 어제까지 이어진 연속 읽은 날 수
  function streak(dates, today) {
    const read = new Set(dates);
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!read.has(dateKey(day))) day.setDate(day.getDate() - 1);
    let n = 0;
    while (read.has(dateKey(day))) {
      n++;
      day.setDate(day.getDate() - 1);
    }
    return n;
  }

  function formatTime(sec) {
    return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  }

  // 단어가 쓰인 영어 문장을 본문에서 찾는다
  function sentenceWith(paragraphs, text) {
    for (const p of paragraphs) {
      const hit = p.split(/(?<=[.?!]”?)\s+/).find((s) => s.includes(text));
      if (hit) return hit;
    }
    return "";
  }

  // 예상 읽기 시간(분). 한국어는 1분에 1,100자(JD님 실측), 영어·독일어는 낱말 수로 잡는다
  const PACE = { ko: 1100, en: 230, de: 210 };
  function minutes(size, lang) {
    return Math.max(1, Math.round(size[lang] / PACE[lang]));
  }

  // 날짜별 기록 { 날짜: { seconds, chars, texts } }. 글자 수는 언어와 상관없이 한국어판 기준이라 서로 견줄 수 있다
  function daily(records, index) {
    const days = {};
    const day = (d) => (days[d] = days[d] || { seconds: 0, chars: 0, texts: [] });
    for (const [id, r] of Object.entries(records)) if (id.startsWith("day-")) day(id.slice(4)).seconds = r.seconds || 0;
    for (const m of index) {
      const r = records[m.id];
      if (!r || !r.date) continue;
      const d = day(r.date);
      d.chars += m.size.ko;
      d.texts.push(m.id);
      if (!records["day-" + r.date]) d.seconds += r.seconds || 0; // 날짜별 시간을 재기 전의 기록
    }
    return days;
  }

  function total(days, from, to) {
    const sum = { seconds: 0, chars: 0, texts: 0 };
    for (const [d, v] of Object.entries(days)) {
      if ((from && d < from) || (to && d > to)) continue;
      sum.seconds += v.seconds;
      sum.chars += v.chars;
      sum.texts += v.texts.length;
    }
    return sum;
  }

  function daysAgo(today, n) {
    return dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n));
  }

  // 같은 방 친구에게 보일 것만 고른다: 최근 31일의 시간·글자·글 수와 읽은 글의 퀴즈 점수
  function shared(records, index, today) {
    const from = daysAgo(today, 30);
    const days = {};
    for (const [d, v] of Object.entries(daily(records, index))) {
      if (d >= from) days[d] = { s: v.seconds, c: v.chars, n: v.texts.length };
    }
    const texts = {};
    index.filter((m) => (records[m.id] || {}).date)
      .sort((a, b) => records[b.id].date.localeCompare(records[a.id].date)).slice(0, 60)
      .forEach((m) => {
        const r = records[m.id];
        texts[m.id] = { d: r.date, s: r.seconds || 0, l: r.lang || "ko", p: r.score || 0, t: r.total || 0 };
      });
    return { days, texts };
  }

  // 아이디: 대소문자와 앞뒤 빈칸은 구분하지 않고 한글도 받는다
  function cleanId(raw) {
    return raw.normalize("NFKC").trim().toLowerCase();
  }
  function idProblem(id) {
    if (id.includes("@")) return "idIsEmail";
    if (/\s/.test(id)) return "idSpace";
    if (!/^[\p{L}\p{N}_.-]{2,20}$/u.test(id) || new TextEncoder().encode(id).length > 30) return "badId";
    return null;
  }
  // Firebase는 이메일만 받으므로 아이디를 가짜 주소로 바꾼다. 영문·숫자·밑줄 밖의 글자는 16진수로 적는다
  function idToEmail(id) {
    const plain = /^[a-z0-9_]+$/.test(id);
    const hex = () => [...new TextEncoder().encode(id)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return (plain ? id : "x." + hex()) + "@reader.example";
  }
  function emailToId(email) {
    const name = email.split("@")[0];
    if (!name.startsWith("x.")) return name;
    return new TextDecoder().decode(new Uint8Array(name.slice(2).match(/../g).map((h) => parseInt(h, 16))));
  }

  // 형광펜 기록. 숫자는 문단 전체(모든 언어), "ko:3:16-47"은 한국어 본문 3번 문단의 16~47번째 글자
  function parseMark(mark) {
    const m = /^(\w\w):(\d+):(\d+)-(\d+)$/.exec(mark);
    return m ? { lang: m[1], paragraph: +m[2], start: +m[3], end: +m[4] } : { paragraph: mark };
  }
  function markRanges(marks, lang, paragraph, length) {
    if (marks.includes(paragraph)) return [{ start: 0, end: length, mark: paragraph }];
    return marks.map((mark) => ({ ...parseMark(mark), mark }))
      .filter((m) => m.lang === lang && m.paragraph === paragraph).sort((a, b) => a.start - b.start);
  }
  // 겹치거나 맞닿은 곳은 하나로 합친다
  function addMark(marks, lang, paragraph, start, end) {
    if (marks.includes(paragraph)) return marks;
    const joined = markRanges(marks, lang, paragraph).filter((m) => m.start <= end && m.end >= start);
    const from = Math.min(start, ...joined.map((m) => m.start));
    const to = Math.max(end, ...joined.map((m) => m.end));
    return [...marks.filter((m) => !joined.some((j) => j.mark === m)), `${lang}:${paragraph}:${from}-${to}`];
  }

  globalThis.Core = {
    dateKey, streak, formatTime, sentenceWith, minutes, daily, total, daysAgo, shared, cleanId, idProblem, idToEmail, emailToId,
    parseMark, markRanges, addMark
  };
})();
