# 자세한 설명

[README](../README.md)에 줄여 적은 것을 여기에 모았습니다.

## 데이터에서 찾은 것

AI 답 원문을 세어 알게 된 것입니다. 모두 GenRank.com 2026년 11월 29일 주 측정입니다.

| 세어 본 것 | 결과 |
|---|---|
| 일본어로 물은 답 882편(질문 158개, AI 6개) 중 포장 색을 알려준 답 | **9편** |
| 같은 882편 중 매장 안 어디에 있는지 알려준 답 | **6편** |
| 한국어로 물은 3위 안 123개 중 일본어 3위 안에도 있는 같은 제품 | **3개** (브랜드까지 넓혀도 12개) |
| 같은 AI에 같은 질문을 세 언어로 물은 111번 중 첫 추천 브랜드가 모두 다른 것 | **77번** |
| 일본어나 영어로 물은 3위 안에 든 한국 제품 6개 중 한국어 3위 안에 그 브랜드가 없는 것 | **4개** |

AI는 무엇을 살지는 말해도 진열대에서 어떻게 알아보는지는 거의 말하지 않습니다. 그래서 그 나라 말로 물은 추천을 진열대 위에 바로 표시합니다. 포장 색을 말한 답의 예는 [진](https://www.genrank.com/ja-jp/q/gins-ja)의 "파란 병"입니다. 한국어 3위 안에 없는 한국 제품 네 개는 티르티르 쿠션(일본 쿠션·베이스 1위), 메디큐브 패드(미국 토너 2위), 바이오던스 마스크(미국 마스크팩 2위), 라네즈 슬리핑 마스크(미국 마스크팩 3위)입니다. 라네즈는 12월 27일 주에 한국어 마스크팩 3위로 올라왔습니다. 여섯 개 모두 [`/diff/`](https://otherpick.pages.dev/diff/)에 GenRank.com 링크와 함께 있습니다. [세는 코드](../web/scripts/count-answers.mjs), [찾은 답 목록](../web/content/jp/answer-facts.json)(낱말로 뽑고 Claude가 읽어 골랐습니다).

## 진열대 재기

`/shelf/`(일본)와 `/us/shelf/`(미국)에서 카메라로 진열대를 비추거나 찍어 둔 사진을 고릅니다.

1. 화면이 잠깐 멈춰 있으면 저절로 찍고, 사진을 여러 칸으로 나눠 포장에 적힌 제품 이름을 읽습니다.
2. 읽은 이름을 추천 목록(일본 959개, 미국 3,110개)과 맞춥니다. 맞은 제품은 크게 잘라 한 번 더 읽고, 두 번 모두 같은 제품일 때만 인정합니다. 회사 이름만 읽힌 제품은 크게 잘라 이름을 다시 읽습니다.
3. 주변은 흑백이 되고 추천받은 제품만 색이 남습니다. 한 화면에 최대 12개까지 이름과 숫자를 함께 띄우고, 가장 많이 추천받은 제품은 노란색으로 표시합니다. 휴대폰을 움직여도 표시가 제품을 따라가게 했습니다. 이 계산은 휴대폰 안에서 합니다.
4. 추천받은 제품이 없으면 없다고 말하고, 직원에게 보여줄 현지어 이름으로 이어 줍니다.

**AI 픽 숫자**는 이 사이트가 만든 값입니다. 같은 품목에서 AI 답에 가장 많이 나온 제품을 100으로 놓고, 이 제품이 나온 횟수를 견준 값입니다. 제품의 성능이나 품질이 아니고, GenRank 순위와도 다릅니다. 순위는 자세히 보기에 따로 적습니다. 브랜드 이름만 추천받은 경우에는 숫자를 붙이지 않습니다.

- 이름 읽기는 Cloudflare Workers AI의 `@cf/google/gemma-4-26b-a4b-it`가 합니다(`web/functions/api/shelf.js`). 이 모델에는 추천 목록을 주지 않습니다. 목록을 주면 진열대에 없는 제품을 있다고 답했기 때문입니다.
- 사진은 이름을 읽는 데만 쓰고 저장하지 않습니다. 새 사진 읽기는 `web/wrangler.toml`의 `AI_ON`으로 켜고 끕니다. 하루 사용량과 한 곳에서 10분 동안 보내는 양에 한도가 있어서, 한도가 차면 다음 날 오전 9시까지 새 사진을 읽지 않습니다. 예시 사진과 품목별 추천은 계속 볼 수 있습니다. 붐빌 때는 사진 한 장에 수십 초가 걸립니다.
- 작은 글자, 세로로 쓴 글자, 멀리서 찍은 사진은 놓칠 수 있습니다. 선반 한두 단만 나오게 가까이 비추는 편이 잘 됩니다.
- 예시 사진은 실제 매장 사진이고 결과는 같은 방법으로 미리 읽어 두었습니다. 찍은 사람과 이용 조건은 이 문서의 `사진`에 있습니다.

## 화면

<p><img src="phone-home.webp" width="190" alt="첫 화면"> <img src="phone-scan.webp" width="190" alt="진열대를 잰 화면"> <img src="phone-result.webp" width="190" alt="결과"> <img src="phone-show.webp" width="190" alt="직원에게 보여주는 화면"> <img src="phone-ai.webp" width="190" alt="언어별 답"></p>

- 품목 묶음 다섯 개마다 노선 색이 하나씩 있고, 노란색(`#FFD21F`)은 가장 중요한 버튼과 숫자가 가장 높은 제품에 씁니다. 화면 아이콘으로 이모지를 쓰지 않습니다.
- 기본은 휴대폰 화면이고 폭 700px, 960px, 1100px부터 넓은 배치로 바뀝니다. 내용이 많으면 탭과 쪽 넘기기로 나눕니다.
- 일본어는 멀리서도 읽기 쉬운 BIZ UDPGothic, 영어는 도로 표지판 글꼴에서 나온 Overpass입니다.
- 확인한 크기: 360x640, 390x664, 390x844, 768x1024, 1024x768, 1366x650, 1440x790, 1440x900, 1920x1080. 크롬에서 크기만 바꿔 쟀고 실제 휴대폰에서 잰 것은 아닙니다.

휴대폰 규칙은 [`global.css`](../web/src/styles/global.css)에 있습니다.

```css
body { min-height: 100dvh; }                                                  /* 주소창이 접혀도 꼭 맞게 */
.show-card { padding: max(1.25rem, env(safe-area-inset-top)) var(--pad) 0; }  /* 카메라 구멍을 피해서 */
.huge { font-size: clamp(1.75rem, min(calc(96cqi / var(--len)), calc(66cqi / var(--area))), 4.25rem); }  /* 긴 이름도 안 잘리게 */
@media (max-height: 500px) and (min-width: 560px) { … }                       /* 옆으로 눕힌 휴대폰 */
```

## 다시 여는 까닭

- 살 것을 담아 두고 매장에서 하나씩 지웁니다. 담은 뒤 순위가 바뀌면 "담을 때 1위, 지금 3위"처럼 알려 줍니다(`web/src/scripts/picked.js`).
- 한국어 순위는 매주 다시 측정됩니다. 12월 27일 주에는 품목 41개 중 5개, 12월 20일 주에는 8개의 한국어 1위가 [지난주와 달라졌습니다](https://otherpick.pages.dev/diff/).
- 한 번 연 화면은 인터넷이 안 되는 매장에서도 열립니다.

## 주소와 출처 링크

883쪽을 미리 만든 HTML로 올립니다. 쪽마다 제목, 설명, 공유 그림이 다릅니다. 순위, 제품, 질문 바로 옆에 그것이 나온 GenRank.com 페이지 링크와 측정 주를 적습니다.

| 이 사이트 | 바로 옆의 GenRank.com 링크 |
|---|---|
| 품목 [`/jp/beer/`](https://otherpick.pages.dev/jp/beer/) | [ja-jp/c/products-food-beer](https://www.genrank.com/ja-jp/c/products-food-beer) |
| 질문 [`/jp/q/gins-ja/`](https://otherpick.pages.dev/jp/q/gins-ja/) | [ja-jp/q/gins-ja](https://www.genrank.com/ja-jp/q/gins-ja) |

## 다른 기능

1. 품목을 고르면 한국어, 일본어, 영어로 물었을 때의 1위가 노선도로 갈라져 나옵니다.
2. `직원에게 보여주기`를 누르면 현지어 제품명과 물어볼 말이 화면 전체에 뜹니다. 직원 쪽으로 돌리고, 직원은 있습니다/없습니다를 눌러 답합니다. 소리로 들려줄 수도 있습니다.
3. 살 것을 담아 두고 매장에서 하나씩 지웁니다. 담은 뒤에 순위가 바뀌면 알려 줍니다. 한 번 연 화면은 인터넷이 끊겨도 열립니다.
4. 제품마다 주소가 있어서 `보내기`로 여행 간 사람에게 부탁할 수 있습니다. 링크 그림에도 현지어 이름이 크게 적혀 있어 그림만 직원에게 보여줘도 됩니다.
5. 한국에서 쓰던 제품 이름을 넣으면 현지어로 물었을 때 몇 위인지 알려 줍니다. 1~3위 밖이어도 AI 답에 나왔으면 어느 질문에서 AI 몇 개가 추천했는지 보여줍니다. `/my/`에서는 여러 개를 한꺼번에 고르고 결과를 링크로 보낼 수 있습니다. 없거나 직원이 없다고 답하면 쓰임이 같은 다른 제품만 대신 띄웁니다. 주방세제 대신 빨래 세제를 내밀지 않습니다.
6. `/ai/`에서 똑같은 질문 24개를 AI 5개에 세 언어로 물은 답을 견줍니다. 세 언어 모두 추천이 나온 111번 중 77번은 맨 먼저 추천한 브랜드가 모두 달랐습니다. 답이 원래 들쭉날쭉해서가 아닌지도 확인했습니다. 86번을 한국어로 3주 뒤 다시 물으면 44번이 같은 브랜드였는데, 언어를 바꾸면 일본어 12번, 영어 16번만 같았습니다.
7. `/diff/`에서 같은 품목 41개의 1위를 견줍니다. 한국어로 물으면 한국 브랜드가 22개, 일본어로 물으면 일본 브랜드가 32개, 영어로 물으면 미국 브랜드가 27개입니다. 한국어 1위가 지난주와 바뀐 품목도 보여줍니다.

세 언어는 모두 같은 주(2026-11-29)에 측정한 순위와 답으로 견줍니다. 한국어는 매주, 일본어와 영어는 몇 주에 한 번 측정되므로 주별 순위 API로 한국어를 현지어와 같은 주에 맞춥니다.

GenRank 순위에 더 붙인 것: 한국어 제품 이름과 설명, 매장 진열대에 적힌 분류 글자, 사는 나이 제한이나 전압 같은 주의할 점, 매장에서 살 수 없는 제품 걸러내기, 1위 브랜드가 처음 나온 나라, 언어마다 다르게 적힌 같은 브랜드 묶기, 한 품목 안에서 쓰임이 다른 제품 나누기. 모두 `web/content/`에 있습니다.

## 데이터

데이터가 화면까지 오는 길:

1. [`scripts/refresh.mjs`](../scripts/refresh.mjs)가 `genrank.runs()`로 새 측정 주가 있는지 봅니다. 저장해 둔 주와 같으면 받지 않고, 새 주면 `genrank.categories()`로 순위를 다시 받습니다.
2. [`scripts/collect.mjs`](../scripts/collect.mjs)가 질문과 AI 답을 받아 `data/raw/`에 저장합니다. 받은 것은 다시 부르지 않습니다.
3. [`web/scripts/build-data.mjs`](../web/scripts/build-data.mjs)와 [`web/scripts/build-shelf.mjs`](../web/scripts/build-shelf.mjs)가 저장한 응답으로 `web/src/data/`와 진열대 추천 목록을 만듭니다.
4. 사이트는 이 데이터로 만든 정적 화면입니다. 사용자 브라우저는 API를 부르지 않고 키도 받지 않습니다.

경로마다 쓰는 곳:

| 경로 | 쓰는 곳 |
|---|---|
| `GET /runs` | 새 측정이 끝났는지 확인, 화면의 측정 주 |
| `GET /categories` | 품목별 1~3위와 한국어 1위 |
| `GET /categories/{key}/history` | 현지어와 같은 주의 한국어 1~3위, 주마다 바뀐 1위 |
| `GET /categories/{key}/questions` | 품목에 딸린 질문 |
| `GET /questions/results`, `GET /questions/{slug}/results` | 질문별 AI 답, 추천한 AI, AI 픽 숫자, 언어별 답 |

화면 값이 응답의 어디에서 왔는지:

| 화면 | `web/src/data/` | API 응답 |
|---|---|---|
| 순위 | `products[].rank` | `/categories`의 `leaders` 순서 |
| 현지어 이름 | `products[].local` | `leaders[].name` |
| AI 6개 중 4개 추천 | `products[].ais`, `aisTotal` | `/questions/results`의 `responses[]`를 `model_id`로 겹치지 않게 센 수 |
| AI 픽 숫자 | `web/shelf-data/`(저장소에 없음) | `/questions/results`의 `responses[].entities[]`에 나온 횟수. 품목에서 가장 많은 제품이 100 |
| 맨 먼저 추천한 것 | `same.json`의 `cells[]` | `responses[].entities[]` 가운데 `rank`가 가장 앞선 것 |
| AI가 참고한 글 | `products[].sources` | 답 본문과 출처 목록의 링크 |
| 주마다 바뀐 1위 | `items[].koWeeks` | `/history`의 `points[]`에서 `rank`가 1인 것 |

받은 원본 응답은 `data/raw/`에 저장해 두고 다시 씁니다. GenRank 이용 조건에 따라 원본은 저장소에 올리지 않고, 화면에 쓰는 품목의 상위 제품만 `web/src/data/`에 남깁니다.

## 배포와 자동 갱신

배포할 때는 `SITE_URL=https://otherpick.pages.dev npm run release`를 씁니다. 다른 곳에 올리면 그 주소를 넣습니다. 시험을 돌리고, 대표 주소와 공유 그림이 맞는지, 검색을 막는 표시나 키가 섞이지 않았는지 확인합니다.

진열대 추천 목록(`web/shelf-data/`)과 이름을 맞추는 표(`web/content/*/shelf-names.json`)는 추천 제품 이름이 거의 다 들어 있어서 GenRank 이용 조건에 따라 저장소에 싣지 않았습니다. 그래서 저장소만 받으면 예시 사진으로 재기까지 됩니다. 새 사진을 읽으려면 추천 목록, `AI_ON`, 달러 상한을 건 AI Gateway 이름(`GATE`)이 필요합니다.

`npm run prep`은 데이터, 글꼴, 공유 그림을 다시 만듭니다. `.github/workflows/refresh.yml`은 저장소 Secrets에 `GENRANK_API_KEY`가 있으면 화~토 새벽에 같은 일을 합니다. `CLOUDFLARE_API_TOKEN`과 `CLOUDFLARE_ACCOUNT_ID`까지 있으면 배포도 이어서 합니다.

## 오류 처리

화면에 나오는 안내 전체입니다. 문구는 `web/content/copy-ui.json`에 있습니다.

| 언제 | 화면 문구 | 코드 |
|---|---|---|
| 검색 결과가 없음 | 없는 이름입니다. 선크림 같은 품목 이름이나 아래 그림으로 찾을 수 있습니다. | `web/src/scripts/home.js` |
| 사진에 추천 제품이 없음 | AI가 추천한 제품 없음 | `web/src/scripts/scan.js` |
| 사진을 읽는 동안 | 제품 이름 읽는 중. n칸 중 n칸, 보통 10~20초 | `web/src/scripts/scan.js` |
| 응답이 느림 | 인터넷이 느려 전에 저장한 화면을 표시합니다. | `web/public/sw.js`, `app.js` |
| 사이트 오류 | 사이트 오류로 전에 저장한 화면을 표시합니다. | `web/public/sw.js`, `app.js` |
| 인터넷이 끊김 | 인터넷 끊김. 열어 본 화면은 계속 볼 수 있습니다. | `web/public/sw.js`, `app.js` |
| 사진 읽기 오류 | 사진 읽기 오류. 잠시 뒤에 다시 시도할 수 있습니다. | `web/functions/api/shelf.js` |
| GenRank.com API에서 새 순위를 못 받음 | 새 순위를 받지 못해 전에 받은 순위를 표시합니다. | `web/src/scripts/app.js` |
| 하루 한도를 다 씀 | 오늘 읽을 수 있는 사진을 다 씀. 내일 오전 9시에 다시 열립니다. | `web/functions/api/shelf.js` |
| 사진에서 이름을 하나도 못 읽음 | 제품 이름을 읽지 못함 | `web/src/scripts/scan.js` |

느린 응답, 서버 오류, 끊김을 나눠 알리는 곳은 `web/public/sw.js`입니다.

```js
if (res.status < 500 || !saved) return res;
event.waitUntil(tellWhy(event, 'error'));                                          // 서버 오류
if (saved) event.waitUntil(tellWhy(event, e.message === 'timeout' ? 'slow' : 'offline')); // 느림, 끊김
```

- API가 느리거나 실패하면 네 번까지 다시 부르고, 하루 한도를 다 쓰면 멈춘 자리부터 다음에 이어받습니다. 빈 순위가 오면 저장하지 않고 지금 데이터를 그대로 둡니다. 자동 갱신이 실패하면 화면 맨 위에 전에 받은 순위라고 알립니다.
- 규칙에 맞지 않는 데이터(순위가 겹치거나 제품이 없는 품목)가 있으면 `build-data`가 멈추고 사이트를 바꾸지 않습니다.
- 화면에서는 검색 결과가 없을 때, 약처럼 다루지 않는 품목일 때, 아직 AI별 답을 못 받은 품목일 때, 인터넷이 끊겼을 때, 측정한 지 오래됐을 때 각각 다른 안내가 나옵니다.

## 폴더

- `web/src/lib/genrank-api.js` GenRank.com API를 부르는 코드. `scripts/`가 이것으로 데이터를 받습니다
- `web/scripts/` 화면용 데이터, 글꼴, 공유 그림 만들기
- `web/functions/` 진열대 사진에서 이름을 읽는 서버 함수. `web/schema.sql`은 하루 사용량을 세는 표
- `web/content/` 화면 문구, 번역, 진열대 글자, 주의할 점
- `web/src/` Astro 사이트. 주소는 `/`, `/us/`, `/shelf/`, `/us/shelf/`, `/my/`, `/diff/`, `/ai/`, `/{나라}/{품목}/`, `/{나라}/{품목}/{제품}/`, `/{나라}/q/{질문}/`
- `web/test/` 데이터, 검색, 제품 맞추기, 화면 따라가기, 검색 노출 시험

## 만든 방법

기획과 확인은 김남주가 했습니다. AI 도구는 이렇게 썼습니다.

- 코드, 제품 이름 번역, 쓰임 나누기, 브랜드 나라와 주의할 점 조사, AI 답 원문 세기: Claude
- 화면 문구 다듬기: Gemini, Claude
- 진열대에서 이름 읽기: Gemma 4 (Cloudflare Workers AI)
- 품목 사진과 사람이 나오는 매장 장면: 이미지 생성 모델. 실제 제품이나 매장이 아닙니다.
- 고칠 점 찾기: GPT, Claude, Gemini, JEV, Drex, Liquid. 공개된 대회 기준에 비춰 부족한 곳을 물어보고 고쳤습니다.

시연 영상은 이 사이트를 누르며 녹화해 Claude로 편집했습니다. 진열대는 예시 사진이고 결과는 미리 읽어 둔 것입니다. 목소리는 Gemini TTS입니다.

## 사진

진열대 예시는 위키미디어 공용의 실제 매장 사진입니다. 원본 주소는 `web/content/shelf-samples.json`에 있고 화면에도 적습니다.

- 에너지 음료: Martin Falbisoner, CC BY-SA 4.0, 일부만 자름
- 술과 음료: General Eccentric, CC BY-SA 2.0
- 캔커피: General Eccentric, CC BY-SA 2.0
- 일본 아이스크림: Kanesue, 퍼블릭 도메인
- 편의점 음료: paranoidnotandroid, CC BY 2.0
- 원두커피: Sharon Hahn Darlin, CC BY 2.0
- 미국 생수와 음료, 아이스크림, 주스: Nielsoncaetanosalmeron, CC BY 4.0, 일부만 자름
- 미국 탄산음료: Nielsoncaetanosalmeron, CC BY 4.0

이 문서의 휴대폰 그림 가운데 진열대가 보이는 세 장은 술과 음료 사진이 들어 있어 CC BY-SA 2.0을 따릅니다. 공유 그림 `web/public/og/home.png`와 `shelf.png`는 에너지 음료 사진을 고쳐 만들었으므로 CC BY-SA 4.0을 따릅니다.

글꼴은 [Pretendard](https://github.com/orioncactus/pretendard), BIZ UDPGothic, Overpass를 썼습니다. 모두 SIL Open Font License 1.1입니다.

깃발은 [flag-icons](https://github.com/lipis/flag-icons)(MIT), AI 표시는 [Lobe Icons](https://github.com/lobehub/lobe-icons)(MIT)와 [Simple Icons](https://github.com/simple-icons/simple-icons)(CC0)에서 가져왔습니다. AI 이름과 표시는 각 회사의 상표이고, 어느 AI의 답인지 알리는 데만 썼습니다.
