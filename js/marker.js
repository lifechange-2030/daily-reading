// 형광펜: 본문을 끌어서 고르면 그 부분을 칠하고, 칠한 곳을 누르면 지운다
window.makeMarker = function ({ el, t, getLang, save }) {
  const bar = el("div", { id: "markbar", role: "status", hidden: true });
  document.body.append(bar);
  const marksOf = (id) => (Store.records()[id] || {}).marks || [];
  let current = null; // 화면에 있는 글 { id, box, paint: [문단 번호] → 다시 그리기 }

  function show(text, ...buttons) {
    clearTimeout(show.timer);
    bar.replaceChildren(...(text ? [el("span", {}, text)] : []), ...buttons.map(([label, act, main]) =>
      el("button", { type: "button", className: main ? "btn" : "", onpointerdown: (e) => e.preventDefault(), onclick: () => { hide(); act(); } }, label)));
    bar.hidden = false;
  }
  function hide() {
    clearTimeout(show.timer);
    bar.hidden = true;
    if (current) current.box.classList.remove("marking");
  }

  function change(id, marks) {
    save(id, { marks });
    if (current && current.id === id) current.paint.forEach((paint) => paint());
  }
  function add(id, marks) {
    const before = marksOf(id);
    getSelection().removeAllRanges();
    change(id, marks);
    show(t().marked, [t().undo, () => change(id, before), true], [t().close, () => {}]);
    show.timer = setTimeout(hide, 6000);
  }

  // 지금 고른 글자를 문단마다 [번호, 시작, 끝]으로 바꾼다
  function selected() {
    const sel = getSelection();
    if (!current || !sel.rangeCount || sel.isCollapsed) return [];
    const range = sel.getRangeAt(0);
    return [...current.box.children].flatMap((p, i) => {
      if (p.tagName !== "P" || !range.intersectsNode(p)) return [];
      const part = document.createRange();
      part.selectNodeContents(p);
      const whole = part.cloneRange();
      if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) part.setStart(range.startContainer, range.startOffset);
      if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) part.setEnd(range.endContainer, range.endOffset);
      const text = part.toString();
      whole.setEnd(part.startContainer, part.startOffset);
      const start = whole.toString().length + text.length - text.trimStart().length;
      return text.trim() ? [[i, start, start + text.trim().length]] : [];
    });
  }
  function addSelected(parts) {
    const id = current.id;
    add(id, parts.reduce((marks, [i, a, b]) => Core.addMark(marks, getLang(), i, a, b), marksOf(id)));
  }

  // 마우스는 손을 떼면 바로 칠하고, 손가락은 고르는 범위를 고칠 수 있게 단추를 띄운다
  let touch = false;
  addEventListener("pointerdown", (e) => { touch = e.pointerType !== "mouse"; }, true);
  addEventListener("pointerup", () => {
    if (!touch) setTimeout(() => { const parts = selected(); if (parts.length) addSelected(parts); });
  });
  document.addEventListener("selectionchange", () => {
    if (!touch) return;
    clearTimeout(selected.timer);
    selected.timer = setTimeout(() => {
      const parts = selected();
      if (parts.length) show("", [t().paint, () => addSelected(parts), true], [t().cancel, () => getSelection().removeAllRanges()]);
    }, 300);
  });

  // 문단 하나를 만들고 칠한 곳을 그린다
  function paragraph(text, i) {
    const p = el("p", { onclick: () => {
      if (!current.box.classList.contains("marking")) return;
      current.box.classList.remove("marking");
      const { id } = current;
      if (!marksOf(id).includes(i)) add(id, [...marksOf(id).filter((m) => !String(m).startsWith(`${getLang()}:${i}:`)), i]);
    } });
    const paint = (id) => {
      const nodes = [];
      let at = 0;
      for (const { start, end, mark } of Core.markRanges(marksOf(id), getLang(), i, text.length)) {
        const ask = (e) => {
          if (!getSelection().isCollapsed || current.box.classList.contains("marking")) return;
          e.stopPropagation();
          show("", [t().unmark, () => change(id, marksOf(id).filter((m) => m !== mark)), true], [t().cancel, () => {}]);
        };
        nodes.push(text.slice(at, start), el("mark", { role: "button", tabIndex: 0, title: t().unmark, onclick: ask,
          onkeydown: (e) => { if (e.key === "Enter") ask(e); } }, text.slice(start, end)));
        at = end;
      }
      p.replaceChildren(...nodes, text.slice(at));
    };
    return { p, paint };
  }

  // 본문을 만든다. 소제목은 칠하지 않는다
  function body(id, className, texts) {
    const paints = [];
    const box = el("div", { className }, ...texts.map((text, i) => {
      if (text.startsWith("## ")) return el("h2", {}, text.slice(3));
      const { p, paint } = paragraph(text, i);
      paints.push(() => paint(id));
      paint(id);
      return p;
    }));
    current = { id, box, paint: paints };
    return box;
  }

  function choose() {
    current.box.classList.add("marking");
    show(t().markHint, [t().cancel, () => {}]);
  }

  return { body, choose, hide };
};
