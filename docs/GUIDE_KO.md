# UI Refiner 가이드

[README](../README_KO.md) | [English](GUIDE.md) | 한국어 | [日本語](GUIDE_JA.md)

README에서 간추린 내용의 전체 설명입니다.

## 빠른 시작

요구사항: Node.js 22.18 이상, npm, Git.

```sh
git clone https://github.com/prentice7725/ui-refiner && cd ui-refiner
npm ci && npx playwright install chromium
npm link                                   # 선택: 어디서든 `ui-refiner` 명령으로 실행

ui-refiner scan your-site.example          # 운영 중인 페이지 점검
ui-refiner scan localhost:5173             # 개발 서버. 고친 뒤 같은 명령을 다시 실행하면 변화 확인
ui-refiner keep record index.html                                  # 리파인 전에 링크·폼·수치·로고·첫 화면 행동 목록 저장
ui-refiner directions deal refine-directions --kind service --tone calm --lang ko   # 세 레인(familiar·tailored·bold)에 히어로 구조, 각 레인의 요소(표면·색 계열·머티리얼), 피할 서체를 배정
ui-refiner directions refine-directions     # 디자인 시안(.html) 세 개를 나란히 비교해 하나 고르기
ui-refiner directions record refine-directions --pick B                # 고른 방향 기록(다른 고객에겐 다른 방향)
ui-refiner theme recommend index.html                              # 페이지에 맞는 테마 최대 3개와 실측 근거, 나머지 테마가 맞지 않는 이유
ui-refiner theme starter care-white --brand "#0b5cab"           # 실측 테마 파일과 brand.css 내보내기, 필요한 사진과 브랜드 색 때문에 깨진 대비 목록
ui-refiner photos "dentist chair" --out assets/stand-in             # 실제 사진이 오기 전까지 쓸 출처 표기 임시 사진(Wikimedia Commons)
ui-refiner directions verify refine-directions index.html             # 완성본이 고른 구조를 지켰는지 확인
ui-refiner system extract index.html                                  # 고른 디자인을 사이트의 다른 페이지용 규칙으로 저장
ui-refiner system check about.html pricing.html                       # 다른 페이지가 그 디자인을 지켰는지 확인
ui-refiner keep check index.html                                   # 기록한 항목, 로고, 첫 화면의 전화·예약·구매·팝업 공지 중 하나라도 잃으면 exit 1
ui-refiner stress index.html                                       # 긴 라벨·이메일·전화번호·큰 숫자를 넣어 320/390/1440px에서 확인, 깨지면 exit 1
ui-refiner responsive index.html --compare https://client.example/  # 1920→320px를 10px씩 좁히며 가로 스크롤·겹침·잘림이 시작되는 너비를 1px 단위로 찾음, 원본에 없던 깨짐이면 exit 1
ui-refiner tasks record https://client.example/                     # 방문자가 하러 오는 일(진료시간·전화·예약·위치·객실 등)을 원본에서 어디서 찾는지 기록
ui-refiner tasks check index.html                                   # 원본에서 되던 과업이 안 되면 exit 1, 클릭이 늘거나 더 내려가야 하면 검토 목록
ui-refiner evaluate index.html --original https://client.example/  # 여섯 항목(AI 인상, 시각 완성도, 브랜드, 차별성, 사용성, 기능)을 따로 판정, 합산 없음; 문제 항목이 있으면 exit 1
ui-refiner similarity index.html other-client/index.html           # 결과물끼리, 출발한 테마 샘플, 같은 업종 실측 사이트와 얼마나 닮았는지 비교 시트로 확인
ui-refiner memory show                                      # 이 프로젝트의 기억: 원본 브랜드, 승인·거절한 디자인, 최근 실행
ui-refiner memory reject theme care-white --said "too cold" # 이 고객에게 사람이 거절한 디자인을 본인의 말과 함께 기록
ui-refiner prefer add surface paper --said "크림 바탕은 이제 그만"   # 이 사람이 원하지 않는 것, 이후 배정에서 제외
```

이것이 전체 흐름입니다. `scan`은 URL, 호스트 이름, 로컬 `.html` 파일을 받으며 별도 설정 없이 대상 프로젝트를 건드리지 않고 점검합니다. `npm link`를 하지 않았다면 `node bin/ui-refiner.mjs scan …`으로 실행합니다.

한국·일본 사이트를 실측한 디자인에서 시작하려면 [skills/ui-refiner-agent/reference/themes](../skills/ui-refiner-agent/reference/themes/README.md)의 테마 14개 가운데 하나를 골라 에이전트에게 그 테마로 만들어 달라고 요청하세요. 테마마다 실측 근거, 토큰, 섹션 뼈대, CSS, 샘플 페이지가 있습니다.

- **리포트 언어**는 페이지를 따릅니다. 일본어 페이지는 일본어, 한국어 페이지는 한국어, 그 밖의 페이지는 영어 리포트를 생성합니다. 항상 같은 언어로 받으려면 `UI_REFINER_LANG=ko`(또는 `ja`, `en`)를 설정하고, 한 번만 바꿀 때는 `--lang`을 씁니다. 브라우저 로케일은 호스트를 따르며(`.jp` → `ja-JP`, `.kr` → `ko-KR`), `--locale`로 바꿀 수 있습니다.
- **다시 스캔하면 자동으로 비교합니다.** 출력 폴더에 같은 페이지의 이전 스캔이 있으면 새 리포트 맨 앞에 전후 비교가 붙습니다. 비교를 끄려면 `--no-compare`, 다른 폴더의 스캔과 비교하려면 `--compare <폴더>`를 씁니다.
- `--source src`는 소스 정적 검사를 추가하고, `--out`은 출력 폴더를 바꿉니다(기본값 `ui-refiner-scan/`).

Claude Code에서는 `/ui-review <주소>` 명령 하나로 스캔, 스크린샷 확인, 리뷰 작성까지 처리합니다([에이전트와 함께 쓰기](#에이전트와-함께-쓰기) 참고).

## `scan` 결과물

출력은 `ui-refiner-scan/`에 저장합니다(`--out`으로 변경).

| 파일 | 내용 |
|---|---|
| `DESIGN_REVIEW.md` | AI 티 지수, 신호별 근거·이유·수정 방향, 기본 품질 표, 일본어 타이포그래피(일본어 페이지), 소스 검사(`--source`), 피한 것, 에이전트의 다음 단계 |
| `scan.json` | 같은 내용의 기계 판독용 데이터 |
| `scan-desktop.png`, `scan-mobile.png` | 지연 로딩 콘텐츠까지 스크롤한 뒤 찍은 1440px·390px 전체 스크린샷 |
| `before-scan-*.png`, `previous-scan.json` | 다시 스캔할 때 나란히 비교하기 위해 보관한 이전 스크린샷과 결과 |

### 고치기 전후 비교

같은 페이지를 같은 폴더로 다시 스캔하면 자동으로 비교합니다. 폴더를 나눠 보관하려면 `--compare`로 이전 폴더를 지정하세요.

```sh
ui-refiner scan localhost:5173                                   # 첫 스캔
# … 페이지 수정 …
ui-refiner scan localhost:5173                                   # 첫 스캔과 자동 비교
ui-refiner scan localhost:5173 --out scan-after --compare scan-before
```

리포트 맨 앞에 비교 섹션이 붙어 AI 티 지수 변화(`전 → 후`), 해결·신규·잔존 신호(강해졌는지 약해졌는지 포함), 규칙별 기본 품질 변화, 일본어 조판 변화, 전후 스크린샷 링크를 보여 줍니다. 경로만 같으면 되므로 운영 사이트와 로컬 개발 서버를 비교해도 됩니다. 다른 페이지나 다른 브라우저 로케일이면 경고를 표시합니다. `examples/ai-slop-landing-ja.html` → `examples/redesign-landing-ja.html` 예시에서는 점수가 `100 → 0`으로 내려가고 신호 13개와 일본어 문제 7개가 해결됩니다.

### AI 티 지수 (0–100)

렌더링된 신호로 계산한 휴리스틱입니다. 강한 신호는 3, 중간은 2, 약한 신호는 1의 가중치를 줍니다. 직접 고른 웹폰트와 실제 이미지가 있으면 각각 점수를 15%씩 낮추지만 신호 목록은 그대로 남깁니다. *보고만* 표시된 신호는 사람이 만든 사이트에서도 AI가 만든 사이트만큼 자주 나와서, 리포트에는 표시하되 점수에는 더하지 않습니다. 이 지수는 어떤 작업도 차단하지 않습니다.

| 신호 | 측정 내용 |
|---|---|
| 보라·남색 그라데이션 히어로 | 글자 뒤의 큰 그라데이션 중 색 정지점 대부분이 보라·남색·분홍인 것 |
| 넓은 그라데이션 | 글자가 있는 넓은 면을 덮는 그라데이션 |
| 그라데이션 글자 | `background-clip: text` 그라데이션(제목이면 강한 신호) |
| 유리 효과 | 반복되는 `backdrop-filter: blur` 상자(고정 내비게이션은 허용) |
| 글로우 | 색이 있고 흐린 그림자 |
| 이모지 아이콘 | 단독이거나 맨 앞에 붙은 아이콘용 이모지(사용자 콘텐츠 속 이모지는 제외) |
| 아이콘 카드 나열 | 한 줄에 놓인 똑같은 둥근 카드 3–4개(각각 제목과 설명 포함) |
| 제목 위 알약 배지 | 헤드라인 바로 위의 알약 모양 배지 |
| 가운데 정렬 | 대부분의 문단이 가운데 정렬 |
| 과한 둥근 모서리 | 거의 모든 상자가 16px 이상 둥금 |
| 카드 안의 카드 | 바깥 카드 3개 이상에서 둥근 상자 안에 둥근 상자가 중첩됨 |
| 둥근 사각형 안의 아이콘 | 아이콘 하나만 든 작고 색이 칠해진 둥근 사각형 3개 이상 |
| 개성 없는 서체 | Inter·Roboto·시스템 서체 하나로 전부 처리 |
| 평평한 크기 단계 | 가장 큰 제목이 본문의 2배 미만(일본어 페이지는 제외, 보고만 함: 영어권 사람 사이트 19%, AI 사이트 8%에서 출현) |
| 기본 강조색 | 손대지 않은 Tailwind indigo/violet/purple(일반 파랑과 Bootstrap 파랑은 보고만) |
| 많은 색상 | UI 색에 유채색 계열 5종 이상 |
| 자간 넓힌 라벨 | 섹션마다 반복되는 작고 자간을 넓힌 대문자 라벨 |
| 번호 라벨 | `"01 / …"`, `"STEP 1 · …"` 식의 섹션 라벨 |
| 마침표 헤드라인 | 마침표로 끝나는 짧은 큰 제목(`"Stay by the sea."`) |
| 종이색과 세리프 | 따뜻한 미색 배경에 세리프 큰 제목(2025–26년의 에디토리얼 템플릿) |
| `transition: all` | 인터랙티브 요소의 계산된 스타일(보고만) |
| 옅은 미색 바탕 | 순백 대신 옅은 회백·미색 페이지 바탕(사람 사이트 약 10%, AI 사이트 25–40%, 보고만 하며 `directions`가 활용) |
| 상투 문구 | 영어·한국어·일본어 상투 문구(`"unlock your potential"`, `잠재력`, `可能性を解き放つ`, `次世代の` …) 2개 이상(보고만 함: 영어권 사람 사이트 14%, AI 사이트 13%에서 출현) |
| 반복되는 일반 CTA | `"Learn more"`, `자세히 보기`, `詳しく見る` … 반복(보고만) |

장식 일러스트, `aria-hidden` 그림, SVG 내부, 고정 내비게이션은 제외해 공들인 브랜드 작업이 걸리지 않게 합니다.

### 기본 품질

내장 `lintapple` 엔진의 보편 규칙을 렌더링된 페이지에서 측정합니다. 글자 대비, 접근 가능한 이름, 폼 라벨, ARIA 참조, 컨트롤 상태, 터치 영역, 가로 넘침, 뷰포트 경계, 폰트 로딩을 봅니다. 서체·크기·문구처럼 프로젝트마다 다른 규칙은 심화 게이트에서 다룹니다.

페이지에 남은 자리표시자(`placeholder-text`)도 함께 보여 줍니다. 0으로 채운 전화번호나 우편번호(`031-000-0000`, `〒530-0000`), 주소 속 `"○○町"`이나 `"OO구"`, `"Lorem ipsum"`, `"[회사명]"`, `@example.com` 주소가 여기에 해당합니다. 이는 AI 티 신호가 아니라 품질 항목입니다. Claude와 Codex가 한 줄 요청으로 만든 한국어·일본어 페이지 79개 중 35개, 사람이 만든 한국·일본 사이트 1,845곳 중 2곳에서 나왔지만, 모델의 문체 버릇이 아니라 사실 정보 없이 만든 데서 비롯하기 때문입니다.

Vercel의 Web Interface Guidelines에서 가져온 규칙 세 개도 같은 방식으로 봅니다. 확대를 막는 viewport 메타(`zoom-disabled`), 휴대폰에서 16px 미만이어서 포커스 시 iOS Safari가 화면을 확대하게 만드는 입력란(`input-zoom`), 붙여넣기를 막는 입력란(`paste-blocked`)입니다. 사람이 만든 한국·일본 사이트 60곳 중 13곳이 확대를 막았고 9곳에 작은 입력란이 있었으므로, AI 티 신호가 아니라 품질 항목으로 분류합니다.

### 일본어 페이지 (日本語)

페이지 대부분이 일본어이면 **日本語タイポグラフィ** 섹션을 추가합니다.

| 검사 | 이유 |
|---|---|
| 서체 지정에 일본어 서체 없음 | OS마다 다른 대체 서체로 보임(AI가 흔히 쓰는 `Inter, sans-serif`) |
| 본문 행간 1.45 미만 | 일본어는 글자면이 커서 긴 글이 답답함(1.7–2.0 권장) |
| 제목 `泣き別れ` | 제목 마지막 줄에 1–2글자만 남음(뷰포트별로 확인) |
| 어색한 줄바꿈 | 큰 제목 줄이 작은 가나나 `ー`로 시작하거나, 짧은 내비게이션·버튼 라벨 안에서 줄이 바뀜(뉴스 목록의 줄바꿈은 개수만 셈) |
| 제목의 `word-break: break-all` | 문절을 무시하고 줄바꿈(`auto-phrase`, BudouX, `<wbr>` 권장) |
| 일본어 기울임꼴 | 일본어 서체에는 이탤릭이 없어 브라우저가 억지로 기울임 |
| 음수 자간 | 영문식 좁은 자간으로 가나·한자가 부딪힘 |
| 12px 미만 글자 | 획이 많은 한자가 뭉개짐(푸터·법적 고지 제외) |
| 반각 가나, 전각 영숫자 | 오래된 인상, 검색·낭독에 불리 |

일본 웹의 관례는 AI 티로 보지 않습니다. Hiragino·Noto Sans JP·Yu Gothic 서체 지정, 작은 로고 `h1`, 높은 밀도는 정상입니다.

섹션 끝에는 일본 사이트 실측치와 비교하는 **日本のサイトとの比較** 표가 붙습니다. 본문 크기, 행간, 제목 대 본문 비율, 글자 크기 수, 색 계열 수, 가운데 정렬·둥근 상자 비율, 대비 부족 요소 수를 비교합니다. 데이터와 수집 방법은 [data/ja-reference/](../data/ja-reference/README.md)에 있습니다.

### 보정 결과

2026년 11월 19일에 현재 채점 방식으로 다시 측정했습니다(사이트가 바뀌면 점수도 바뀌고, 응답하지 않는 사이트가 생겨 집합 크기가 조금 달라졌습니다). 스크립트: `scripts/calibrate-scan.mjs`, `scripts/rescore.mjs`.

| 집합 | 사이트 수 | 중앙 점수 | 20점 이상 |
|---|---:|---:|---:|
| ChatGPT로 만든 사이트(조정용) | 30 | 38 | 70% |
| 사람이 만든 사이트(조정용) | 26 | 0 | 0% |
| Lovable/v0 사이트(검증용) | 39 | 31 | 69% |
| 디자인 스튜디오·수상작·에디토리얼 사이트(검증용) | 29 | 0 | 0% |
| Replit/Lovable 갤러리 사이트(추가) | 76 | 33 | 74% |
| 한국·글로벌 브랜드·언론·공공·개인 사이트(추가) | 55 | 4 | 9% |
| 업종별 한국 사람이 만든 사이트(`data/genre-reference`) | 776 | 0 | 7% |
| 업종별 일본 사람이 만든 사이트(`data/genre-reference`) | 1014 | 0 | 3% |
| Claude Opus 5.5가 한 줄 요청으로 만든 한국어·일본어 페이지(`scripts/calibration-ai-krjp.tsv`, 벤치마크 페이지 7개 포함) | 43 | 33 | 81% |
| 같은 요청을 Codex(`gpt-6.2-sol`)로 만든 페이지 | 36 | 24 | 64% |
| `examples/ai-slop-landing.html`, `ai-slop-landing-ja.html` | 2 | 100 | |

추가 세트(`scripts/calibration-extra.tsv`)는 기준을 정한 뒤에 넣었습니다. 점수가 가장 약한 곳은 이 세트의 사람 쪽입니다. `toss.im`, `shopify.com`, `allbirds.com`, `loom.com` 같은 대형 SaaS·소비자 브랜드는 보라 그라데이션, 카드 나열, 유리 효과를 똑같이 써서 27–38점이 나옵니다. 업종별 한국 사이트에서 잘못 걸리는 이유는 빽빽한 배너, 팝업, 카드 나열, 그라데이션, 이모지, 유리 효과 같은 한국 상업 사이트 스타일 때문입니다.

한국어·일본어 AI 페이지는 2026년 11월 19일에 한 줄 요청 36개(한국어 18, 일본어 18)를 두 도구로 한 번씩 만든 것입니다. Codex에는 기본 내장 스킬만 보이게 했습니다. 한국어 페이지(77%)가 일본어 페이지(70%)보다 잘 잡힙니다. 2026년 11월 20일부터 한국어·일본어 페이지에서는 크림색 바탕에 세리프 제목(`paper-serif`)을 강한 신호로 셉니다. 이 AI 페이지의 44–50%, 사람이 만든 한국·일본 사이트의 0.5–1.5%에 나왔고, 강한 신호로 바꾸자 79페이지 중 7개를 더 잡았습니다(`65% → 73%`). 사람 사이트는 19점이던 일본 사이트 3곳이 20점이 됐습니다.

아직 20점 미만인 Codex 페이지는 대부분 점수가 붙는 신호가 없습니다. 연한 세이지 바탕, 오른쪽 절반의 사진, 줄표로 시작하는 작은 라벨, 히어로 아래 아이콘 카드 한 줄인데, 이를 감지하는 신호가 아직 없습니다. 점수 없이 보고만 하던 두 신호(제목의 한 단어만 다른 색, 살짝 물든 바탕)에 한국어·일본어 페이지에서 점수를 주는 방안을 시험했지만 채택하지 않았습니다. 따로 떼어 둔 요청 12개에서 24개 중 1개를 더 잡는 데 그쳤고, 사람이 만든 한국·일본 사이트 중 20점 이상인 비율은 약 1%p 늘어났기 때문입니다. 점수가 낮다고 좋은 디자인이라는 뜻은 아니며, AI가 만든 사이트의 4분의 1 이상은 여전히 20점 미만입니다.

## 에이전트와 함께 쓰기

[skills/ui-refiner-agent/SKILL.md](../skills/ui-refiner-agent/SKILL.md)의 스킬은 세 가지 절차를 정의합니다.

- **점검**: `scan`을 돌리고 스크린샷을 먼저 본 뒤 신호마다 맞는지 판단합니다. 판정, 근본 원인 2–3개, 원인별 리디자인 방향(보존할 것 포함), 사용자가 실제로 겪을 품질 문제를 보고합니다.
- **고치기(refine)**: 스캔하고 지켜야 할 것을 적은 뒤 첫 화면 시안 세 개를 만들어 사용자가 고르게 합니다(`ui-refiner directions <폴더>`가 스크린샷을 나란히 보여 줍니다). 실제 콘텐츠로 고유 요소를 넣고 근본 원인별로 고치되 구조부터 바로잡습니다(알약 배지, 두 색 헤드라인, 로고 이름 줄, 아이콘 카드, 숫자 3개, 후기 3개, 요금제 3단, FAQ, CTA 띠로 이어지는 정형 순서). 사실을 지어내거나 다른 정형 스타일로 갈아끼우지 않고, 남은 신호가 의도한 것이 될 때까지 다시 스캔합니다(최대 세 번).
- **만들기**: 프로젝트와 내장 `suta` 지침을 읽고, 마크업 전에 디자인 방향을 정해 나열된 기본값을 피합니다. 그다음 개발 서버를 `scan`해 의도하지 않은 부분을 고칩니다(최대 두 번).

설치해 두면 CLI를 직접 쓸 일이 거의 없습니다. 말로 시키거나(`"example.co.jp 디자인 점검해줘"`, `"AI 티 안 나게 랜딩 페이지 만들어줘"`, `"지적된 거 고치고 다시 비교해줘"`), Claude Code에서 슬래시 명령을 씁니다.

```
/ui-review https://example.co.jp
/ui-review localhost:5173 강한 신호를 고치고 다시 스캔해줘
/ui-refine landing.html
```

설치 방법은 다음과 같습니다.

| 에이전트 | 방법 |
|---|---|
| Claude Code (플러그인) | `/plugin marketplace add prentice7725/ui-refiner` 후 `ui-refiner` 설치. 플러그인 폴더에서 `npm ci && npx playwright install chromium` 한 번 실행 |
| Claude Code / Codex (프로젝트별) | [빠른 시작](../README_KO.md#빠른-시작)에 따라 `tools/ui-refiner`를 준비한 뒤 `node tools/ui-refiner/scripts/install-agent-skill.mjs .`를 실행합니다(`--host claude`, `codex`, 기본값 `both`). Claude Code에는 `.claude/skills/ui-refiner-agent`, `/ui-review`·`/ui-refine` 명령과 편집 후·종료 훅을 등록하고, Codex에는 `.agents/skills/ui-refiner-agent`를 설치합니다. |

내장 디자인 지식은 `vendor/suta/skills/suta`(한국어)에 있습니다. AI 슬롭 금지선, 레이아웃·모션 값, 테스트된 UI 패턴 57종을 담고 있습니다.

### Modern Web Guidance와 함께 쓰기 (선택)

UI Refiner는 페이지가 어떻게 보일지를 정합니다. [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance)는 다이얼로그, 폼, 이미지, 로딩, 접근성 등 페이지를 어떻게 만들지를 다루는 별도 스킬입니다. 함께 쓰려면 `"Modern Web Guidance로 landing.html 리파인해줘"`처럼 요청하거나, 프로젝트에 설치해 두면(`npx modern-web-guidance@latest install`) 스킬이 알아서 사용합니다. 기본값은 꺼짐입니다. 세 페이지를 쓴 경우와 안 쓴 경우로 비교했을 때 접근성과 권장 사항 점수가 같았습니다.

## 심화 QA 게이트 (선택)

개발이나 CI에서 강제 게이트가 필요한 프로젝트는 `init` + `check`로 프로젝트 정책에 맞춰 `suta` 정적 검사와 `lintapple` 렌더링 검사를 실행합니다. 라우트, 상호작용 상태, 베이스라인, 변경 줄 범위, 증거 이미지, ARIA 비교, 시각 회귀, SARIF/HTML 내보내기, 리뷰 패킷을 지원합니다.

```sh
node tools/ui-refiner/bin/ui-refiner.mjs init --dir "$PWD" --locale ko-KR
node tools/ui-refiner/bin/ui-refiner.mjs check --config ui-refiner.config.json
```

종료 코드: `0` 통과(사람 검토가 남을 수 있음), `1` 위반, `2` 오류 또는 검사 범위 누락, `3` 부분 범위 통과. 기본 정책은 시스템 UI 서체만 허용하므로 강제하기 전에 `ui-policy.json`을 승인된 타이포그래피에 맞추세요.

전체 문서: [docs/gate/README_KO.md](gate/README_KO.md) · [English](gate/README.md) · [日本語](gate/README_JA.md). 에이전트 절차: [reference/quality-gate.md](../skills/ui-refiner-agent/reference/quality-gate.md).

## 한계

- `scan`은 뷰포트마다 불러온 상태 하나만 봅니다. 상호작용 상태, 로그인이 필요한 페이지, 앱 전체의 일관성은 심화 게이트나 사람 확인이 필요합니다.
- 지수는 휴리스틱이지 취향 판정이 아닙니다. 점수가 낮다고 좋은 디자인이라는 뜻은 아니며, 의도된 브랜드 그라데이션은 괜찮습니다. 최종 시각 승인은 사람이 합니다.
- 비전 모델을 호출하지 않습니다. 시각 판단은 스크린샷을 읽는 에이전트가 합니다.
- Canvas 앱, Godot·Phaser UI, 게임 HUD는 대상이 아닙니다.
- 스크린샷과 리포트에 페이지 내용이 담길 수 있으니 공유 전에 확인하세요.

## 개발

```sh
npm test                 # 단위 테스트
npm run smoke:scan       # 실제 브라우저: 영어·일본어 슬롭 픽스처 vs 기본 데모
npm run smoke:ui         # 그 밖의 스모크: smoke:gate, smoke:routes, smoke:visual, …
```

CI가 모든 테스트를 실행합니다([.github/workflows/ci.yml](../.github/workflows/ci.yml)). 내장 엔진은 고정 버전과 해시로 검증합니다([vendor/UPSTREAM.json](../vendor/UPSTREAM.json)). 변경 사항은 [CHANGELOG.md](../CHANGELOG.md), 배경 조사는 [docs/](./)에 있습니다.
