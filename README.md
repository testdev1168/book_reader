# 책 읽기 · Book Reader

TXT, Markdown, 텍스트 PDF, 스캔 이미지 PDF 파일을 기기에 저장하고 읽는 모바일 우선 PWA입니다. 파일 처리, PDF 텍스트 추출, OCR은 모두 브라우저에서 이루어지며 외부 서버로 문서를 전송하지 않습니다.

## 기능

- TXT, MD, MARKDOWN 파일 여러 개 가져오기(파일당 최대 10MB)
- 텍스트·스캔 PDF 가져오기(파일당 최대 50MB)
- 본문이 없는 PDF에서 한국어·영문 OCR 자동 실행
- 파일 읽기, PDF 텍스트 확인, OCR 페이지 내부 인식 비율까지 연동된 전체 진행률 표시
- IndexedDB를 사용한 책 본문·읽기 위치 저장
- 글자 크기, 라이트·다크·시스템 테마 설정
- 온라인 네트워크 우선·오프라인 캐시 대체 방식의 Service Worker와 일반 5초·OCR 60초 네트워크 대기 제한
- Android Chrome과 iPhone Safari 홈 화면 설치 지원

Markdown과 PDF는 서식이 적용된 화면이 아니라 추출하거나 인식한 원문 텍스트 형태로 표시합니다. PDF 원본 레이아웃과 이미지는 유지되지 않습니다. 암호로 보호된 PDF와 EPUB은 지원하지 않습니다.

## 스캔 PDF OCR 안내

- PDF 페이지를 이미지로 렌더링한 후 Tesseract.js로 글자를 인식합니다.
- SIMD를 지원하는 기기에서는 빠른 SIMD 엔진을 자동 선택하고, 미지원 기기에서는 호환 엔진을 사용합니다.
- 한국어(`kor`)와 영문(`eng`) 모델을 함께 사용합니다.
- OCR 엔진과 언어 모델은 앱 시작할 때 다운로드하지 않고 스캔 PDF를 처음 처리할 때 로드합니다. 첫 인식에는 인터넷이 필요하며, 이후 브라우저 캐시를 사용할 수 있습니다.
- 인식 정확도는 원본 해상도, 기울기, 조명, 글자 크기와 언어에 따라 달라집니다. 선명하고 곧게 정렬된 페이지에서 가장 잘 동작합니다.
- OCR 결과에 오탈자가 포함될 수 있으므로 중요한 내용은 원본과 대조해야 합니다.

## 로컬 실행

```bash
npm ci
python3 -m http.server 8080
```

브라우저에서 `http://localhost:8080`을 엽니다. Service Worker와 설치 기능은 localhost 또는 HTTPS에서 동작합니다. PDF.js와 Tesseract 런타임은 `vendor/`에 포함되어 있습니다.

## 검증

Node.js 20 이상이 필요합니다.

```bash
npm ci
npm run check
npm test
```

테스트는 파일 형식·진행률 계산·PWA 자산, 실제 영문 PDF와 ToUnicode 한글 PDF의 텍스트 추출, 스캔 PDF의 OCR 분기, 페이지 렌더링 정리, Service Worker 동작을 검증합니다. 실제 Tesseract 엔진이 번들한 한국어·영문 모델로 이미지 속 글자를 읽는 통합 테스트도 포함됩니다.

PDF.js 또는 OCR 버전을 변경한 후에는 다음 명령으로 배포 파일을 동기화해야 합니다.

```bash
npm run sync:vendors
```

CI와 배포 워크플로도 `vendor/`가 잠긴 의존성 버전 및 언어 모델 버전과 일치하는지 확인합니다.

## GitHub Pages 배포

1. 이 변경 사항을 `main` 브랜치에 병합합니다.
2. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
3. `main`에 푸시하거나 **Actions → Deploy PWA to GitHub Pages → Run workflow**를 실행합니다.
4. 배포가 끝나면 `https://<owner>.github.io/<repository>/`에서 앱을 엽니다.

이 저장소의 앱 주소는 `https://testdev1168.github.io/book_reader/`입니다.

## 모바일 설치

- **Android · Chrome:** 브라우저 메뉴에서 **앱 설치** 또는 **홈 화면에 추가**를 선택합니다.
- **iPhone · Safari:** 공유 버튼에서 **홈 화면에 추가**를 선택합니다.

앱을 한 번 열어 Service Worker 캐시가 완료되면 네트워크가 없어도 앱 셸과 기기에 저장한 책을 읽을 수 있습니다. OCR 엔진은 첫 스캔 인식 때 별도로 캐시됩니다.

## 데이터 안내

책 본문은 브라우저의 IndexedDB에, 읽기 설정은 localStorage에 저장됩니다. PDF는 원본 파일이 아니라 추출하거나 인식한 텍스트를 저장합니다. 브라우저 사이트 데이터를 삭제하면 책과 읽기 위치도 함께 삭제되므로 별도의 백업이 필요합니다.

## 프로젝트 구조

- `index.html`, `styles.css`, `app.js`: 앱 화면, 파일 처리 진행률과 동작
- `lib/db.js`: IndexedDB 저장소
- `lib/book-utils.js`: 파일 이름·본문·진행률 유틸리티
- `lib/pdf.js`, `lib/pdf-text.js`: PDF.js 로딩과 페이지별 텍스트 추출
- `lib/pdf-ocr.js`, `lib/ocr-pages.js`: 스캔 페이지 렌더링과 OCR 처리
- `vendor/pdfjs/`: PDF.js 엔진, Worker, CMap, 표준 폰트와 라이선스
- `vendor/tesseract/`: Tesseract 엔진, Worker, LSTM 코어, 한국어·영문 모델과 라이선스
- `scripts/sync-pdfjs.mjs`, `scripts/sync-tesseract.mjs`: 잠긴 버전에서 배포 파일 동기화
- `service-worker.js`, `manifest.webmanifest`, `icons/`: 오프라인 및 설치 지원
- `tests/`: Node.js 기본 테스트 러너를 사용하는 단위·통합·정적 검증
- `.github/workflows/ci.yml`: 푸시와 PR 검증
- `.github/workflows/deploy.yml`: `main` 브랜치의 GitHub Pages 배포
