// 화면 문구 3개 언어(한국어·영어·독일어)
window.UI = {
  ko: {
    heading: "오늘의 독서", challenge: "오늘 도전할", minutes: (n) => `${n}분`, minutesText: (n) => `${n}분 글`,
    all: "전체", back: "뒤로", textTools: "글자 크기와 읽기 도구", sizes: ["작게", "기본", "크게"], theme: "화면 밝기 전환", progress: "본문", fold: "독서 바 접기·펴기",
    name: "오늘의 독해", home: "읽기", words: "단어장", me: "내 기록", langLabel: "언어 선택",
    today: "오늘의 글", published: (d) => `유튜브 공개 ${d}`, done: "읽음",
    mark: "형광펜", markHint: "문단을 누르면 칠해집니다.", finish: "다 읽었어요", source: "출처",
    sourceNote: "원문을 바탕으로 새로 쓴 글입니다.", quiz: "이해 확인", check: "채점하기", again: "다시 풀기",
    right: "정답", wrong: "내 답", evidence: "근거 문단 보기", score: (s, t) => `${t}문제 중 ${s}문제 맞음`,
    summary: "쉽게 읽는 영상 요약", summaryNote: "영상에서 말한 내용을 순서대로 쉽게 풀었습니다. 시각을 누르면 영상의 그 대목이 열립니다.", gist: "한눈에 보기", flow: "영상 순서대로", watchFrom: (s) => `영상 ${s}부터 보기`,
    wordsIn: "이 글의 영어 단어와 표현", wordsEmpty: "여기에 보일 단어가 없습니다.",
    know: "아는 단어", wordTabs: { unknown: "모르는 단어", known: "아는 단어", all: "전체" },
    streak: "연속 읽은 날", count: "읽은 글", accuracy: "퀴즈 정답률", history: "읽은 글",
    historyEmpty: "아직 읽은 글이 없습니다. 글을 끝까지 읽고 ‘다 읽었어요’를 누르면 여기에 남습니다.",
    localNote: "로그인하지 않으면 기록이 이 브라우저에만 남습니다.",
    noLogin: "로그인 기능은 아직 연결되지 않았습니다. 지금은 기록이 이 브라우저에만 남습니다.",
    loading: "불러오는 중입니다.", loadError: "기록 서버에 연결하지 못했습니다. 새로고침해 주세요.",
    id: "아이디 (영문 소문자·숫자·밑줄 3~20자)", pw: "비밀번호 (8자 이상)",
    pwNote: "이메일을 받지 않아 비밀번호를 되찾을 수 없습니다. 잊지 않게 적어 두세요. 다른 곳에서 쓰는 비밀번호는 쓰지 마세요.",
    signIn: "로그인", signUp: "새로 가입", signOut: "로그아웃", hello: (id) => `${id} 님의 기록`,
    saveError: "기록을 저장하지 못했습니다.", articleError: "글을 불러오지 못했습니다.",
    errors: {
      badId: "아이디는 영문 소문자·숫자·밑줄 3~20자로 적어 주세요.", badPw: "비밀번호는 8자 이상이어야 합니다.",
      "auth/email-already-in-use": "이미 있는 아이디입니다.", "auth/invalid-credential": "아이디나 비밀번호가 맞지 않습니다.",
      "auth/too-many-requests": "시도가 너무 많습니다. 잠시 뒤 다시 해 주세요.", other: "처리하지 못했습니다. 잠시 뒤 다시 해 주세요."
    }
  },
  en: {
    heading: "Today’s reading", challenge: "Today’s challenge", minutes: (n) => `${n} min`, minutesText: (n) => `${n}-minute text`,
    all: "All", back: "Back", textTools: "Text size and reading tools", sizes: ["Small", "Normal", "Large"], theme: "Switch light or dark", progress: "Text", fold: "Fold or unfold the reading bar",
    name: "Daily Reading", home: "Read", words: "Vocabulary", me: "My record", langLabel: "Choose language",
    today: "Today’s read", published: (d) => `On YouTube since ${d}`, done: "Read",
    mark: "Highlighter", markHint: "Tap a paragraph to highlight it.", finish: "I’ve finished", source: "Source",
    sourceNote: "This text was newly written, based on the source.", quiz: "Check your understanding", check: "Check answers", again: "Try again",
    right: "Correct", wrong: "Your answer", evidence: "Show the paragraph", score: (s, t) => `${s} of ${t} correct`,
    summary: "The video in simple words", summaryNote: "What was said in the video, in order and in simple language. Tap a time to open the video at that point.", gist: "At a glance", flow: "Step by step", watchFrom: (s) => `Watch from ${s}`,
    wordsIn: "Words and expressions in this text", wordsEmpty: "No words to show here.",
    know: "I know this", wordTabs: { unknown: "To learn", known: "Known", all: "All" },
    streak: "Day streak", count: "Texts read", accuracy: "Quiz accuracy", history: "Texts read",
    historyEmpty: "Nothing here yet. Read a text to the end and press “I’ve finished” to add it.",
    localNote: "Unless you sign in, your record stays in this browser only.",
    noLogin: "Sign-in is not connected yet. For now, your record stays in this browser only.",
    loading: "Loading.", loadError: "Could not reach the record server. Please reload the page.",
    id: "User name (3–20 lowercase letters, digits or underscores)", pw: "Password (at least 8 characters)",
    pwNote: "We don’t ask for an email, so a lost password can’t be recovered. Write it down, and don’t reuse one from another site.",
    signIn: "Sign in", signUp: "Create account", signOut: "Sign out", hello: (id) => `${id}’s record`,
    saveError: "Your record could not be saved.", articleError: "The text could not be loaded.",
    errors: {
      badId: "Use 3–20 lowercase letters, digits or underscores for the user name.", badPw: "The password needs at least 8 characters.",
      "auth/email-already-in-use": "This user name is taken.", "auth/invalid-credential": "The user name or password is wrong.",
      "auth/too-many-requests": "Too many attempts. Please try again later.", other: "That didn’t work. Please try again later."
    }
  },
  de: {
    heading: "Heute lesen", challenge: "Für heute", minutes: (n) => `${n} Min.`, minutesText: (n) => `${n}-Minuten-Text`,
    all: "Alle", back: "Zurück", textTools: "Schriftgröße und Lesewerkzeuge", sizes: ["Klein", "Normal", "Groß"], theme: "Hell oder dunkel", progress: "Text", fold: "Leseleiste ein- oder ausklappen",
    name: "Täglich lesen", home: "Lesen", words: "Wortschatz", me: "Mein Verlauf", langLabel: "Sprache wählen",
    today: "Text des Tages", published: (d) => `Auf YouTube seit ${d}`, done: "Gelesen",
    mark: "Textmarker", markHint: "Tippen Sie auf einen Absatz, um ihn zu markieren.", finish: "Fertig gelesen", source: "Quelle",
    sourceNote: "Dieser Text wurde auf Grundlage der Quelle neu geschrieben.", quiz: "Verständnis prüfen", check: "Antworten prüfen", again: "Noch einmal",
    right: "Richtig", wrong: "Ihre Antwort", evidence: "Absatz anzeigen", score: (s, t) => `${s} von ${t} richtig`,
    summary: "Das Video in einfachen Worten", summaryNote: "Was im Video gesagt wurde, der Reihe nach und in einfacher Sprache. Tippen Sie auf eine Zeit, um das Video an dieser Stelle zu öffnen.", gist: "Auf einen Blick", flow: "Der Reihe nach", watchFrom: (s) => `Video ab ${s} ansehen`,
    wordsIn: "Englische Wörter und Ausdrücke zu diesem Text", wordsEmpty: "Hier gibt es keine Wörter.",
    know: "Kenne ich", wordTabs: { unknown: "Zu lernen", known: "Bekannt", all: "Alle" },
    streak: "Tage in Folge", count: "Gelesene Texte", accuracy: "Richtige Antworten", history: "Gelesene Texte",
    historyEmpty: "Noch nichts gelesen. Lesen Sie einen Text zu Ende und drücken Sie „Fertig gelesen“.",
    localNote: "Ohne Anmeldung bleibt Ihr Verlauf nur in diesem Browser gespeichert.",
    noLogin: "Die Anmeldung ist noch nicht eingerichtet. Ihr Verlauf bleibt vorerst nur in diesem Browser gespeichert.",
    loading: "Wird geladen.", loadError: "Der Server ist nicht erreichbar. Bitte laden Sie die Seite neu.",
    id: "Benutzername (3–20 Kleinbuchstaben, Ziffern oder Unterstriche)", pw: "Passwort (mindestens 8 Zeichen)",
    pwNote: "Wir fragen keine E-Mail-Adresse ab. Ein vergessenes Passwort lässt sich daher nicht zurücksetzen. Notieren Sie es und verwenden Sie keines von einer anderen Website.",
    signIn: "Anmelden", signUp: "Konto erstellen", signOut: "Abmelden", hello: (id) => `Verlauf von ${id}`,
    saveError: "Der Verlauf konnte nicht gespeichert werden.", articleError: "Der Text konnte nicht geladen werden.",
    errors: {
      badId: "Der Benutzername braucht 3–20 Kleinbuchstaben, Ziffern oder Unterstriche.", badPw: "Das Passwort braucht mindestens 8 Zeichen.",
      "auth/email-already-in-use": "Dieser Benutzername ist vergeben.", "auth/invalid-credential": "Benutzername oder Passwort ist falsch.",
      "auth/too-many-requests": "Zu viele Versuche. Bitte versuchen Sie es später erneut.", other: "Das hat nicht geklappt. Bitte versuchen Sie es später erneut."
    }
  }
};
