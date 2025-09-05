# Indiana Cave Run (Firebase, 3 스크린 버전)

완전 초보자용 가이드: 서버 없이 **Firebase Hosting + Firestore**로 무료 배포

## 필요한 것
- Google 계정, Chrome
- Node.js 설치(권장 LTS)
- Firebase CLI 설치: `npm install -g firebase-tools`

## 0) 이 폴더 구성
```
public/
  index.html        # 3개 화면(SPA)
  style.css
  app.js
  firebase-config.js   # 여기에 본인 Firebase 웹앱 설정을 붙여넣기
  data/items.json      # 아이템(무게/가치/이미지)
  assets/backgrounds/bg.jpg
  assets/music/background_music.mp3
  assets/items/*.png
firestore.rules         # Firestore 보안 규칙(읽기/등록만 허용)
firestore.indexes.json  # 리더보드 정렬용 복합 인덱스
firebase.json           # Hosting/Firestore 설정
```

## 1) Firebase 콘솔에서 프로젝트 만들기
1. https://console.firebase.google.com → **프로젝트 만들기**
2. **Firestore Database** 생성(프로덕션 모드 OK)
3. **웹 앱 추가** → 구성 값(firebaseConfig) 복사

## 2) 코드에 연결값 붙여넣기
- `public/firebase-config.js` 열기 → 복사한 구성 값으로 교체
```js
export const firebaseConfig = {
  apiKey: "…",
  authDomain: "PROJECT_ID.firebaseapp.com",
  projectId: "PROJECT_ID",
  storageBucket: "PROJECT_ID.appspot.com",
  messagingSenderId: "…",
  appId: "…"
};
```

## 3) 로컬에서 Firebase 초기화 & 배포
```bash
npm install -g firebase-tools   # 최초 1회
firebase login
firebase init
# Hosting + Firestore 설정 선택
# ? What do you want to use as your public directory? -> public
# ? Configure as a single-page app? -> N
# ? Set up automatic builds/deploys with GitHub? -> N
# Firestore rules -> firestore.rules
# Firestore indexes -> firestore.indexes.json
firebase deploy
```
- 완료되면 CLI에 **Hosting URL**이 표시됩니다 → 그 주소를 공유하면 모두 플레이 가능
- 리더보드는 Firestore에 저장되어 **링크를 닫았다가 다시 들어와도 유지**됩니다.

## 4) 화면 구성(3개 화면)
- **1번(초기 화면)**: 게임 설명, 시작하기 버튼
- **2번(가방 담기)**: 카드 클릭으로 담기 / 타이머 / 자동 최적화 / 자동 선택 / 종료 버튼
- **3번(결과 화면)**: 내 점수/최적 이론 점수/총 무게, 닉네임 입력 후 리더보드 등록, Top 10 표시

## 5) 자주 하는 변경
- 제한시간: `public/app.js` → `timerMs = 120000` (밀리초)
- 배낭 용량: `capacity = 49`
- 리더보드 Top N: `limit(10)` 값을 변경
- 아이템 데이터: `public/data/items.json` 수정
- 이미지 교체: `public/assets/...` 파일 교체

## 6) 문제 해결
- 리더보드 정렬이 동작하지 않으면 → Firestore가 복합 인덱스 생성 요청을 할 수 있음
  - `firestore.indexes.json`가 포함되어 있으니 `firebase deploy` 다시 수행
- 음악/이미지 파일 교체 후 반영이 늦으면 → 브라우저 새로고침(Ctrl+F5)

즐거운 운영! 부스가 끝나면 Firestore 콘솔에서 `scores` 컬렉션을 비우면 초기화됩니다.
