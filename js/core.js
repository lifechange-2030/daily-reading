// 화면과 무관한 계산(날짜, 연속 읽은 날, 예문 찾기) 모음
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

  globalThis.Core = { dateKey, streak, formatTime, sentenceWith };
})();
