// 읽기 기록 저장소: 로그인하면 Firestore, 아니면 이 브라우저의 localStorage
(function () {
  const LOCAL_KEY = "daily-reading:records";
  const SDK = "https://www.gstatic.com/firebasejs/12.6.0/";
  const listeners = [];
  let fb = null;
  let user = null;
  let records = readLocal();
  let status = window.FIREBASE_CONFIG ? "loading" : "local"; // loading | ready | local | error

  function readLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || {}; } catch (e) { return {}; }
  }
  function notify() { listeners.forEach((f) => f()); }

  async function start() {
    if (!window.FIREBASE_CONFIG) return;
    try {
      const [app, auth, fs] = await Promise.all(
        ["app", "auth", "firestore"].map((m) => import(SDK + "firebase-" + m + ".js"))
      );
      const a = app.initializeApp(window.FIREBASE_CONFIG);
      fb = { auth, fs, a: auth.getAuth(a), db: fs.getFirestore(a) };
      auth.onAuthStateChanged(fb.a, onUser);
    } catch (e) {
      console.error(e);
      status = "error";
      notify();
    }
  }

  async function onUser(u) {
    user = u;
    records = u ? {} : readLocal();
    status = u ? "loading" : "ready";
    notify();
    if (!u) return;
    let next = {};
    let nextStatus = "ready";
    try {
      const snap = await fb.fs.getDocs(fb.fs.collection(fb.db, "users", u.uid, "records"));
      snap.forEach((d) => { next[d.id] = d.data(); });
    } catch (e) {
      console.error(e);
      nextStatus = "error";
    }
    if (user !== u) return; // 불러오는 사이 로그아웃했거나 계정이 바뀜
    records = { ...next, ...records }; // 불러오는 사이 저장한 기록을 남긴다
    status = nextStatus;
    notify();
  }

  async function save(id, patch) {
    records[id] = { ...records[id], ...patch };
    if (user) {
      await fb.fs.setDoc(fb.fs.doc(fb.db, "users", user.uid, "records", id), patch, { merge: true });
    } else {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(records));
    }
  }

  // 숫자를 더한다. 두 기기에서 같은 날 읽어도 서로 덮어쓰지 않는다
  async function addSeconds(id, n) {
    records[id] = { ...records[id], seconds: ((records[id] || {}).seconds || 0) + n };
    if (user) {
      await fb.fs.setDoc(fb.fs.doc(fb.db, "users", user.uid, "records", id), { seconds: fb.fs.increment(n) }, { merge: true });
    } else {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(records));
    }
  }

  // 친구 방: rooms/코드 아래 members/사용자번호에 각자 자기 기록 요약만 올린다
  const roomCode = () => (user && (records.room || {}).code) || null;
  const memberDoc = (code) => fb.fs.doc(fb.db, "rooms", code, "members", user.uid);
  async function createRoom(summary) {
    const code = [...crypto.getRandomValues(new Uint8Array(10))].map((n) => "abcdefghjkmnpqrstuvwxyz23456789".charAt(n % 31)).join("");
    await fb.fs.setDoc(fb.fs.doc(fb.db, "rooms", code), { owner: user.uid });
    await enter(code, summary);
  }
  async function joinRoom(code, summary) {
    const room = await fb.fs.getDoc(fb.fs.doc(fb.db, "rooms", code));
    if (!room.exists()) return false;
    await enter(code, summary);
    return true;
  }
  async function enter(code, summary) {
    const old = roomCode();
    await fb.fs.setDoc(memberDoc(code), { name: window.Store.userId(), ...summary });
    await save("room", { code });
    if (old && old !== code) await fb.fs.deleteDoc(memberDoc(old));
  }
  async function leaveRoom() {
    await fb.fs.deleteDoc(memberDoc(roomCode()));
    await save("room", { code: "" });
  }
  async function share(summary) {
    if (roomCode()) await fb.fs.setDoc(memberDoc(roomCode()), { name: window.Store.userId(), ...summary });
  }
  async function members() {
    const snap = await fb.fs.getDocs(fb.fs.collection(fb.db, "rooms", roomCode(), "members"));
    return snap.docs.map((d) => ({ mine: d.id === user.uid, ...d.data() }));
  }

  window.Store = {
    start,
    save,
    addSeconds,
    roomCode,
    createRoom,
    joinRoom,
    leaveRoom,
    share,
    members,
    onChange: (f) => listeners.push(f),
    records: () => records,
    status: () => status,
    userId: () => (user ? Core.emailToId(user.email) : null),
    signIn: (id, pw) => fb.auth.signInWithEmailAndPassword(fb.a, Core.idToEmail(id), pw),
    signUp: (id, pw) => fb.auth.createUserWithEmailAndPassword(fb.a, Core.idToEmail(id), pw),
    signOut: () => fb.auth.signOut(fb.a)
  };
})();
