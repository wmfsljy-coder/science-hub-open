# site/ — 허브 화면(Next.js) 소스

배포판의 첫 화면·과목·지도안/QR·칠판모드·영상 모음·자료실·QR 모음·판 구조 지도를 만듭니다.
GitHub Actions(.github/workflows/pages.yml)가 저장소에 올릴 때마다 자동으로 빌드하므로, 보통은 손댈 일이 없습니다.

## 내 컴퓨터에서 빌드해 보기(선택)

```bash
cd site
npm ci
BASE_PATH=/<저장소 이름> npm run build      # PowerShell: $env:BASE_PATH="/<저장소 이름>"; npm run build
npm run assemble                            # 과목 폴더를 out/ 에 더함
npm run serve -- --base /<저장소 이름>       # http://localhost:4173/<저장소 이름>/
```

- 과목·단원 목록은 `scripts/fetch-content.mjs` 가 저장소 뿌리의 과목 폴더에서 읽습니다(`lib/courses.json` 이 과목 목록).
- 자료실 표는 뿌리 `resources/index.html`, 영상 연결은 `data/videos.json`, 소단원 목록은 `data/sections.js`.
- `lib/origin.json` 의 `open: true` 가 배포판 모드입니다(교사 화면 메뉴는 뿌리 `class-config.js` 에 웹 앱 주소가 있을 때만 브라우저에서 보임).
