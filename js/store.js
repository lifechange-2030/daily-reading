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
  function email(id) { return id + "@reader.example"; }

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

  window.Store = {
    start,
    save,
    onChange: (f) => listeners.push(f),
    records: () => records,
    status: () => status,
    userId: () => (user ? user.email.split("@")[0] : null),
    signIn: (id, pw) => fb.auth.signInWithEmailAndPassword(fb.a, email(id), pw),
    signUp: (id, pw) => fb.auth.createUserWithEmailAndPassword(fb.a, email(id), pw),
    signOut: () => fb.auth.signOut(fb.a)
  };
})();
