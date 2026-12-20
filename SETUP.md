# 공개 순서

## 1. Firebase (로그인과 기록)
1. https://console.firebase.google.com 에서 프로젝트를 만든다. 애널리틱스는 끈다. 요금제는 Spark(무료) 그대로 둔다.
2. Authentication → 로그인 방법 → **이메일/비밀번호**를 켠다.
3. Firestore Database를 **프로덕션 모드**로 만든다. 위치는 서울(asia-northeast3)을 고른다.
4. Firestore → 규칙에 `firestore.rules` 내용을 붙여 넣고 게시한다.
5. 프로젝트 설정 → 내 앱 → 웹 앱을 추가하고, 나온 `firebaseConfig` 값을 `js/firebase-config.js`의 `null` 자리에 넣는다.

## 2. GitHub (사이트)
1. 공개 저장소를 빈 상태로 만든다(README 추가 안 함).
2. 이 폴더를 그 저장소의 `main`에 올린다.
3. Settings → Pages → Deploy from a branch → `main` / `(root)`를 고른다.
4. 나온 주소의 도메인(`아이디.github.io`)을 Firebase Authentication → 설정 → 승인된 도메인에 추가한다.

## 3. 확인
계정 2개로 가입해 한쪽에서 읽은 기록이 다른 쪽에 보이지 않는지 본다.
