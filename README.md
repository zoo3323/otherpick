# AI 추천 스캐너

진열대를 비추면 AI가 추천한 제품만 색이 남고 이름과 숫자가 뜹니다. 일본이나 미국 매장에서 장을 보는 한국인이 진열대 앞에서 엽니다. 그 나라 말로 AI에게 물었을 때 추천받은 제품을 찾아 주고, 없으면 직원에게 보여줄 현지어 이름을 화면 가득 띄웁니다.

- 바로 써 보기: https://otherpick.pages.dev
- 시연 영상: https://www.youtube.com/watch?v=4xGp5hkQusc
- 일본 45개, 미국 41개 품목 (2026년 12월판). 처음 이름은 "같은 물건 다른 추천"이었습니다.
- 출처: [GenRank.com](https://www.genrank.com). GenRank.com 개발·영상 공모전 2027 개발 트랙 참가작, 참가번호 0403

## 데이터에서 찾은 것

AI 답 원문을 세어 알게 된 것입니다. 모두 GenRank.com의 2026년 11월 29일 주 측정입니다.

| 세어 본 것 | 결과 |
|---|---|
| 일본어로 물은 답 882편(질문 158개, AI 6개) 중 포장 색을 알려준 답 | **9편** |
| 같은 882편 중 매장 안 어디에 있는지 알려준 답 | **6편** |
| 한국어로 물은 1~3위 123개 중 일본어 1~3위에도 있는 같은 제품 | **3개** (브랜드까지 넓혀도 12개) |
| 같은 AI에 같은 질문을 세 언어로 물은 111번 중 첫 추천 브랜드가 모두 다른 것 | **77번** |

AI는 무엇을 살지는 말해도 진열대에서 어떻게 알아보는지는 거의 말하지 않습니다. 한국에서 미리 물어보고 가도 일본에서 추천하는 제품과 거의 겹치지 않습니다. 그래서 그 나라 말로 물은 추천을 진열대 위에 바로 표시합니다.

포장 색을 말한 답의 예: [진](https://www.genrank.com/ja-jp/q/gins-ja)의 "파란 병이 눈에 띈다". 세는 코드는 [`web/scripts/count-answers.mjs`](web/scripts/count-answers.mjs), 찾은 답 목록은 [`answer-facts.json`](web/content/jp/answer-facts.json)입니다. 낱말로 후보를 뽑은 뒤 Claude가 문장을 읽어 골랐습니다.

## 진열대를 비추면

GenRank.com 추천에 휴대폰 카메라, 포장 글자 읽기, 현지어 소리를 엮었습니다. 같은 품목이라도 눈앞 진열대에 있는 것만 골라 주므로 매장마다 결과가 다릅니다.

1. 사진을 여러 칸으로 나눠 포장에 적힌 이름을 읽고, 추천 목록(일본 959개, 미국 3,110개)과 맞춥니다. 두 번 읽어 모두 같은 제품일 때만 인정합니다.
2. 주변은 흑백이 되고 추천 제품만 색이 남습니다. 휴대폰을 움직여도 이름표가 제품을 따라갑니다.
3. 추천 제품이 없으면 없다고 말하고, 직원에게 보여줄 현지어 이름으로 이어 줍니다. 직원이 "없습니다"를 누르면 쓰임이 같은 다음 제품이 뜹니다.

## 화면

<p>
  <img src="docs/phone-home.webp" width="190" alt="휴대폰 첫 화면. 위쪽 측정기에 맥주 진열대가 있고 아래에 품목이 놓여 있다" />
  <img src="docs/phone-scan.webp" width="190" alt="진열대를 잰 화면. 주변은 흑백이고 추천 제품 9개에 이름과 숫자가 붙어 있다" />
  <img src="docs/phone-result.webp" width="190" alt="결과 화면. 제품마다 현지어 이름, 순위, 추천한 AI 수, AI 픽 숫자가 있다" />
  <img src="docs/phone-show.webp" width="190" alt="직원에게 보여주는 화면. 일본어 제품 이름이 크게 떠 있다" />
  <img src="docs/phone-ai.webp" width="190" alt="언어별 답 화면. AI 5개가 세 언어로 답한 맥주를 견준다" />
</p>

매장에서 한 손으로 보는 휴대폰 화면이 기본입니다. 폭 700px, 960px, 1100px부터 넓은 배치로 바뀝니다. 휴대폰을 위한 규칙 몇 개를 [`global.css`](web/src/styles/global.css)에서 옮깁니다.

```css
body { min-height: 100dvh; }                                                      /* 주소창이 접혀도 화면에 꼭 맞게 */
.show-card { padding: max(1.25rem, env(safe-area-inset-top)) var(--pad) 0; }      /* 카메라 구멍을 피해서 */
.huge { font-size: clamp(1.75rem, min(calc(96cqi / var(--len)), calc(66cqi / var(--area))), 4.25rem); }  /* 이름이 길어도 잘리지 않게 */
@media (max-height: 700px) and (max-width: 699px) { … }                            /* 작은 휴대폰 */
@media (max-height: 500px) and (min-width: 560px) { … }                            /* 옆으로 눕힌 휴대폰 */
```

- 모양은 철도 노선도와 역 안내판에서 가져왔습니다. 품목 묶음 다섯 개마다 노선 색이 하나씩 있고, 노란색(`#FFD21F`)은 가장 중요한 버튼과 숫자가 가장 높은 제품에 씁니다.
- 어느 화면도 아래로 스크롤하지 않습니다. 내용이 많으면 탭과 쪽 넘기기로 나눕니다.
- 일본어는 멀리서도 읽기 쉬운 BIZ UDPGothic, 영어는 도로 표지판 글꼴에서 나온 Overpass입니다.
- 크기 아홉 가지(360x640, 390x664, 390x844, 768x1024, 1024x768, 1366x650, 1440x790, 1440x900, 1920x1080)에서 글자가 잘리거나 겹치지 않는지 확인했습니다. 크롬에서 크기를 바꿔 쟀습니다.


## 다시 여는 까닭

- 살 것을 담아 두고 매장에서 하나씩 지웁니다. 담은 뒤 순위가 바뀌면 "담을 때 1위, 지금 3위"처럼 알려 줍니다.
- 순위는 매주 다시 측정됩니다. 12월 20일 주에는 품목 41개 중 8개의 한국어 1위가 지난주와 달라졌고, [`/diff/`](https://otherpick.pages.dev/diff/)에서 볼 수 있습니다.
- 한 번 연 화면은 인터넷이 끊겨도 열립니다. 인터넷이 안 되는 매장에서도 담은 것과 현지어 이름을 봅니다.

## 실행

Node 24 이상이 필요합니다. 정리한 데이터가 저장소에 있어서 API 키 없이 됩니다.

```bash
cd web
npm ci
npm run build      # dist/ 에 정적 사이트를 만듭니다
npm run preview    # http://localhost:4321
npm test
```

데이터를 새로 받으려면 저장소 맨 위 `.env`에 `GENRANK_API_KEY=받은_키`를 적고(커밋되지 않습니다) `node scripts/refresh.mjs`, `cd web && npm run prep && npm run build`를 차례로 실행합니다.

## 화면에서 알리는 오류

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

느린 응답, 서버 오류, 끊김을 나눠 알리는 곳은 `web/public/sw.js`입니다.

```js
if (res.status < 500 || !saved) return res;
event.waitUntil(tellWhy(event, 'error'));                                          // 서버 오류
if (saved) event.waitUntil(tellWhy(event, e.message === 'timeout' ? 'slow' : 'offline')); // 느림, 끊김
```

API가 느리거나 실패하면 네 번까지 다시 부릅니다. 빈 순위가 오면 저장하지 않고 지금 데이터를 그대로 둡니다.

## 쓴 GenRank.com API

기본 주소는 `https://www.genrank.com/api/v2`이고, 부르는 코드는 [`web/src/lib/genrank-api.js`](web/src/lib/genrank-api.js) 한 파일입니다. 화면의 순위, 추천한 AI 수, AI 픽 숫자, 언어별 답은 모두 이 응답으로 만듭니다.

| 경로 | 쓰는 곳 |
|---|---|
| `GET /runs` | 새 측정이 끝났는지 확인, 화면의 측정 주 |
| `GET /categories` | 품목별 1~3위와 한국어 1위 |
| `GET /categories/{key}/history` | 현지어와 같은 주의 한국어 1~3위, 주마다 바뀐 1위 |
| `GET /categories/{key}/questions` | 품목에 딸린 질문 |
| `GET /questions/results`, `GET /questions/{slug}/results` | 질문별 AI 답, 추천한 AI, AI 픽 숫자, 언어별 답 |

받은 응답은 `data/raw/`에 저장해 두고 씁니다. 새 주가 나왔을 때만 다시 받습니다. [`scripts/refresh.mjs`](scripts/refresh.mjs)가 이 일을 하고, 저장소 Secrets에 키를 넣으면 [`refresh.yml`](.github/workflows/refresh.yml)이 화~토 새벽마다 돌립니다.

```js
const before = lastWeek(runs[lang]), now = lastWeek(r.runs), file = `data/raw/${name}`;
if (!force && now === before && fs.existsSync(file)) { console.log(`${lang}: ${now} 주 그대로`); continue; }
const index = await genrank.categories(lang);
```

## 주소와 출처 링크

883쪽을 미리 만든 HTML로 올립니다. 로그인이 없고, 개인 목록인 `/list/`만 빼고 882쪽이 검색에 열려 있습니다. 쪽마다 제목, 설명, 공유 그림이 다릅니다. 순위 옆에는 그 순위가 나온 GenRank.com 페이지 링크와 측정 주를 적습니다.

| 이 사이트 | 옆에 있는 GenRank.com 링크 |
|---|---|
| 품목 [`/jp/beer/`](https://otherpick.pages.dev/jp/beer/) | [ja-jp/c/products-food-beer](https://www.genrank.com/ja-jp/c/products-food-beer) |
| 제품 [`/jp/beer/0n3p9oy/`](https://otherpick.pages.dev/jp/beer/0n3p9oy/) | [ja-jp/e/アサヒ-ドライゼロ](https://www.genrank.com/ja-jp/e/%E3%82%A2%E3%82%B5%E3%83%92-%E3%83%89%E3%83%A9%E3%82%A4%E3%82%BC%E3%83%AD) |
| 질문 [`/jp/q/baby-boardgames-best-toddler-boardgames-ja/`](https://otherpick.pages.dev/jp/q/baby-boardgames-best-toddler-boardgames-ja/) | [ja-jp/q/baby-boardgames-best-toddler-boardgames-ja](https://www.genrank.com/ja-jp/q/baby-boardgames-best-toddler-boardgames-ja) |

## 더 읽을 것

진열대를 재는 방법과 한계, AI 픽 숫자, 다른 기능, 응답과 화면 값의 짝, 폴더, 만든 방법, 사진과 글꼴 이용 조건은 [`docs/details.md`](docs/details.md)에 있습니다. 위 휴대폰 그림의 진열대 사진은 General Eccentric, CC BY-SA 2.0입니다.

판매 순위나 현지인 설문이 아니라 AI가 답한 추천입니다.
