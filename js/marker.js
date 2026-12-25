// 형광펜: 본문을 끌어서 고르면 그 부분을 칠하고, 칠한 곳을 누르면 지운다
window.makeMarker = function ({ el, t, getLang, save }) {
  const bar = el("div", { id: "markbar", role: "status", hidden: true });
  document.body.append(bar);
  const marksOf = (id) => (Store.records()[id] || {}).marks || [];
  // 가가 메뉴에 놓이는 안내. 칠하거나 지우면 바뀐다
  const status = el("span", { className: "marks-status", role: "status" });
  function tell(text, done) {
    const guest = !Store.userId();
    status.replaceChildren(el("span", {}, text),
      guest ? el("a", { href: "#/me" }, t().signIn) : done ? el("a", { href: "#/notebook" }, t().seeNotebook) : "");
  }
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
    const text = Store.userId() ? t().marked : t().markedHere;
    tell(text, true);
    show(text, [t().undo, () => { change(id, before); tell(t().dragHint); }, true], [t().close, () => {}]);
    show.timer = setTimeout(hide, 4500);
  }

  // 지금 고른 글자를 문단마다 [번호, 시작, 끝]으로 바꾼다
  function selected() {
    const sel = getSelection();
    if (!current || !sel.rangeCount || sel.isCollapsed) return [];
    const range = sel.getRangeAt(0);
    return [...current.box.children].filter((n) => n.tagName !== "FIGURE").flatMap((p, i) => {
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

  const paintSelected = () => { const parts = selected(); if (parts.length) addSelected(parts); };

  // 마우스: 끌어서 고르고 손을 떼면 칠한다
  let mouse = true;
  addEventListener("pointerdown", (e) => { mouse = e.pointerType === "mouse"; }, true);
  addEventListener("pointerup", () => { if (mouse) setTimeout(paintSelected); });

  // 손가락: 글 위를 옆으로 쓸면 고르고, 떼면 칠한다. 위아래로 움직이면 화면을 넘기는 것으로 본다
  const HOLD = 420; // 이만큼 누르고 있으면 어느 쪽으로 움직여도 고르기로 본다
  let finger = null;
  function caretAt(x, y) {
    const c = document.caretPositionFromPoint ? document.caretPositionFromPoint(x, y) : document.caretRangeFromPoint(x, y);
    if (!c) return null;
    const node = c.offsetNode || c.startContainer;
    return current.box.contains(node) ? [node, c.offsetNode ? c.offset : c.startOffset] : null;
  }
  function touchStart(e) {
    const { clientX: x, clientY: y } = e.touches[0];
    const from = e.touches.length === 1 && !current.box.classList.contains("marking") && caretAt(x, y);
    finger = from ? { x, y, from, at: Date.now(), drag: false } : null;
  }
  function touchMove(e) {
    if (!finger) return;
    const { clientX: x, clientY: y } = e.touches[0];
    if (!finger.drag) {
      const dx = Math.abs(x - finger.x);
      const dy = Math.abs(y - finger.y);
      if (Math.max(dx, dy) < 8) return;
      if (!e.cancelable || (dy > dx && Date.now() - finger.at < HOLD)) { finger = null; return; }
      finger.drag = true;
    }
    e.preventDefault();
    const to = caretAt(x, y);
    if (to) getSelection().setBaseAndExtent(...finger.from, ...to);
  }
  function touchEnd() {
    const chosen = finger && (finger.drag || Date.now() - finger.at >= HOLD);
    finger = null;
    if (chosen) paintSelected();
  }
  // 휴대폰의 선택 손잡이로 골랐을 때도 손잡이가 멈추면 칠한다
  document.addEventListener("selectionchange", () => {
    clearTimeout(selected.timer);
    if (!mouse) selected.timer = setTimeout(() => { if (!finger) paintSelected(); }, 700);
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
          show("", [t().unmark, () => { change(id, marksOf(id).filter((m) => m !== mark)); tell(t().unmarked, true); }, true], [t().cancel, () => {}]);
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
    box.addEventListener("touchstart", touchStart, { passive: true });
    box.addEventListener("touchmove", touchMove, { passive: false });
    box.addEventListener("touchend", touchEnd);
    box.addEventListener("touchcancel", () => { finger = null; });
    box.addEventListener("contextmenu", (e) => { if (!mouse) e.preventDefault(); });
    current = { id, box, paint: paints };
    const marks = marksOf(id).length;
    tell(marks ? t().markCount(marks) : t().dragHint, marks);
    return box;
  }

  function choose() {
    current.box.classList.add("marking");
    show(t().markHint, [t().cancel, () => {}]);
  }

  return { body, choose, hide, status };
};
