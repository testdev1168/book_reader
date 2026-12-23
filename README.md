# 책 읽기 · Book Reader

TXT와 Markdown 파일을 기기에 저장하고 오프라인으로 읽는 모바일 우선 PWA입니다. 빌드 도구나 외부 라이브러리 없이 HTML, CSS, JavaScript만 사용합니다.

## 기능

- TXT, MD, MARKDOWN 파일 여러 개 가져오기(파일당 최대 10MB)
- IndexedDB를 사용한 책 본문·읽기 위치 저장
- 글자 크기, 라이트·다크·시스템 테마 설정
- Service Worker를 이용한 앱 셸 오프라인 캐시
- Android Chrome과 iPhone Safari 홈 화면 설치 지원
- 책 내용과 설정을 외부 서버로 전송하지 않는 로컬 우선 동작

Markdown 파일은 서식이 적용된 화면이 아니라 원문 텍스트 형태로 표시합니다. EPUB과 PDF는 현재 지원하지 않습니다.

## 로컬 실행

```bash
python3 -m http.server 8080
```

브라우저에서 `http://localhost:8080`을 엽니다. Service Worker와 설치 기능은 localhost 또는 HTTPS에서 동작합니다.

## 검증

Node.js 20 이상이 필요합니다. 별도의 패키지 설치는 필요 없습니다.

```bash
npm run check
npm test
```

## GitHub Pages 배포

1. 이 변경 사항을 `main` 브랜치에 병합합니다.
2. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
3. `main`에 푸시하거나 **Actions → Deploy PWA to GitHub Pages → Run workflow**를 실행합니다.
4. 배포가 끝나면 `https://<owner>.github.io/<repository>/`에서 앱을 엽니다.

이 저장소의 예상 주소는 `https://testdev1168.github.io/book_reader/`입니다. Pages Source가 GitHub Actions로 설정되어 있지 않으면 배포 작업이 실패할 수 있습니다.

## 모바일 설치

- **Android · Chrome:** 브라우저 메뉴에서 **앱 설치** 또는 **홈 화면에 추가**를 선택합니다.
- **iPhone · Safari:** 공유 버튼에서 **홈 화면에 추가**를 선택합니다.

앱을 한 번 열어 Service Worker 캐시가 완료되면 네트워크가 없어도 앱 셸과 기기에 저장한 책을 읽을 수 있습니다.

## 데이터 안내

책 본문은 브라우저의 IndexedDB에, 읽기 설정은 localStorage에 저장됩니다. 브라우저 사이트 데이터를 삭제하면 책과 읽기 위치도 함께 삭제되므로 별도의 백업이 필요합니다.

## 프로젝트 구조

- `index.html`, `styles.css`, `app.js`: 앱 화면과 동작
- `lib/db.js`: IndexedDB 저장소
- `lib/book-utils.js`: 파일 이름·본문·읽기 진행률 유틸리티
- `service-worker.js`, `manifest.webmanifest`, `icons/`: 오프라인 및 설치 지원
- `tests/`: Node.js 기본 테스트 러너를 사용하는 단위·정적 검증
- `.github/workflows/ci.yml`: 푸시와 PR 검증
- `.github/workflows/deploy.yml`: `main` 브랜치의 GitHub Pages 배포
